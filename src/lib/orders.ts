import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { store } from "@/config/store";
import { getVariant } from "./catalog";
import { db, tx } from "./db";
import { isTestEnv, siteUrl } from "./env";
import { enqueueOrderEmail } from "./email";
import { commitReserved, release, reserve, takeUnreserved, type Line } from "./inventory";
import { activeProvider, providerById } from "./payments";
import type { PaymentProvider } from "./payments/types";
import type { ParsedResult } from "./payments/types";
import { buildQuote, type Problem } from "./quote";

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "fulfilled"
  | "payment_failed"
  | "cancelled"
  | "expired"
  | "payment_error"
  | "needs_review"
  | "paid_stock_conflict";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment",
  paid: "Paid — to fulfil",
  fulfilled: "Shipped",
  payment_failed: "Payment failed",
  cancelled: "Payment cancelled",
  expired: "Expired",
  payment_error: "Payment could not start",
  needs_review: "Needs review",
  paid_stock_conflict: "Paid — stock conflict",
};

export const RETRYABLE: OrderStatus[] = ["payment_failed", "cancelled", "expired", "payment_error"];

export type Customer = {
  email: string;
  name: string;
  phone: string;
  address: { line1: string; line2?: string; city: string; region?: string; postcode?: string; country: string };
};

export type OrderRow = {
  id: number;
  ref: string;
  access_key: string;
  status: OrderStatus;
  test: number;
  email: string;
  name: string;
  phone: string;
  address_json: string;
  country: string;
  shipping_rate_id: string;
  shipping_label: string;
  shipping_minor: number;
  subtotal_minor: number;
  tax_minor: number;
  total_minor: number;
  currency: string;
  reserved_until: string | null;
  stock_held: number;
  note: string | null;
  tracking: string | null;
  created_at: string;
  paid_at: string | null;
  fulfilled_at: string | null;
};

export type ItemRow = {
  sku: string;
  device: string;
  design: string;
  colorway: string;
  unit_minor: number;
  qty: number;
  currency: string;
};

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
function newRef(): string {
  const bytes = crypto.randomBytes(7);
  return "RI-" + [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const sqlNow = (offsetMinutes = 0) =>
  new Date(Date.now() + offsetMinutes * 60_000).toISOString().replace("T", " ").slice(0, 19);

export function getOrder(ref: string, d: DatabaseSync = db()): OrderRow | null {
  return (d.prepare("SELECT * FROM orders WHERE ref = ?").get(ref) as OrderRow | undefined) ?? null;
}

export function getItems(orderId: number, d: DatabaseSync = db()): ItemRow[] {
  return d.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id").all(orderId) as ItemRow[];
}

const itemLines = (d: DatabaseSync, orderId: number): Line[] =>
  getItems(orderId, d).map((i) => ({ sku: i.sku, qty: i.qty }));

/** Release stock for abandoned payments. Safe to call often. */
export function sweepExpired(d: DatabaseSync) {
  const rows = d
    .prepare("SELECT id FROM orders WHERE status = 'pending_payment' AND stock_held = 1 AND reserved_until < ?")
    .all(sqlNow()) as { id: number }[];
  for (const r of rows) {
    release(d, itemLines(d, r.id));
    d.prepare("UPDATE orders SET status = 'expired', stock_held = 0 WHERE id = ?").run(r.id);
  }
}

export type CreateResult =
  | { ok: true; ref: string; accessKey: string; redirectUrl: string }
  | { ok: false; error: string; problems?: Problem[] };

/**
 * Create an order from a cart, reserve its stock and start a payment.
 * Everything that affects the charge is recomputed here from server data.
 */
export async function placeOrder(lines: Line[], customer: Customer, rateId: string, method?: string): Promise<CreateResult> {
  const provider = method ? providerById(method) : activeProvider();
  if (!provider) return { ok: false, error: method ? "That payment method isn’t available. Please choose another." : "Checkout is not open yet." };

  const created = tx((d) => {
    sweepExpired(d);
    const stock = (sku: string) =>
      ((d.prepare("SELECT on_hand - reserved AS a FROM inventory WHERE sku = ?").get(sku) as { a: number } | undefined)?.a ?? 0);
    const q = buildQuote(lines, customer.address.country, rateId, stock);
    if (q.lines.length === 0) return { ok: false as const, error: "Your cart is empty." };
    if (q.problems.length) return { ok: false as const, error: "Some items in your cart changed.", problems: q.problems };
    if (!q.shipping || q.shipping.id !== rateId)
      return { ok: false as const, error: "That shipping option isn’t available for this address. Please choose again." };

    const conflicts = reserve(d, q.lines);
    if (conflicts.length)
      return {
        ok: false as const,
        error: "Some items just went out of stock.",
        problems: conflicts.map((c) => ({ kind: "stock" as const, sku: c.sku, available: c.available })),
      };

    const ref = newRef();
    const accessKey = crypto.randomBytes(18).toString("base64url");
    const info = d
      .prepare(
        `INSERT INTO orders (ref, access_key, status, test, email, name, phone, address_json, country,
          shipping_rate_id, shipping_label, shipping_minor, subtotal_minor, tax_minor, total_minor, currency,
          reserved_until, stock_held)
         VALUES (?, ?, 'pending_payment', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      )
      .run(
        ref,
        accessKey,
        isTestEnv() ? 1 : 0,
        customer.email,
        customer.name,
        customer.phone,
        JSON.stringify(customer.address),
        customer.address.country.toUpperCase(),
        q.shipping.id,
        q.shipping.label + (q.shipping.estimate ? ` (${q.shipping.estimate})` : ""),
        q.shipping.amount,
        q.subtotal,
        q.tax,
        q.total,
        q.currency,
        sqlNow(store.reservationMinutes),
      );
    const orderId = Number(info.lastInsertRowid);
    const ins = d.prepare(
      "INSERT INTO order_items (order_id, sku, device, design, colorway, unit_minor, qty, currency) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    );
    for (const l of q.lines) {
      const v = getVariant(l.sku)!;
      ins.run(orderId, l.sku, l.device, l.design, v.colorwayName, l.unit, l.qty, q.currency);
    }
    return { ok: true as const, orderId, ref, accessKey, total: q.total, currency: q.currency };
  });

  if (!created.ok) return created;
  return startAttempt(provider, created.orderId, created.ref, created.accessKey, created.total, created.currency);
}

async function startAttempt(
  provider: PaymentProvider,
  orderId: number,
  ref: string,
  accessKey: string,
  total: number,
  currency: string,
): Promise<CreateResult> {
  const n = (db().prepare("SELECT COUNT(*) AS n FROM payment_attempts WHERE order_id = ?").get(orderId) as { n: number }).n + 1;
  const merchantTxId = `${ref.replace("-", "")}A${n}`; // 8–16 chars, unique per attempt
  db().prepare("INSERT INTO payment_attempts (order_id, provider, merchant_tx_id) VALUES (?, ?, ?)").run(
    orderId,
    provider.id,
    merchantTxId,
  );
  const base = siteUrl();
  const back = `${base}/order/${ref}?k=${accessKey}`;
  try {
    const r = await provider.createCheckout({
      merchantTxId,
      amountMinor: total,
      currency,
      orderRef: ref,
      resultUrl: `${base}/api/payments/${provider.id}/return`,
      notificationUrl: `${base}/api/payments/${provider.id}/webhook`,
      cancelUrl: back,
    });
    db().prepare("UPDATE payment_attempts SET checkout_id = ?, status = 'redirected' WHERE merchant_tx_id = ?").run(
      r.checkoutId,
      merchantTxId,
    );
    return { ok: true, ref, accessKey, redirectUrl: r.redirectUrl };
  } catch (e) {
    console.error("[checkout] provider error", e);
    tx((d) => {
      const o = d.prepare("SELECT stock_held FROM orders WHERE id = ?").get(orderId) as { stock_held: number };
      if (o.stock_held) release(d, itemLines(d, orderId));
      d.prepare("UPDATE orders SET status = 'payment_error', stock_held = 0 WHERE id = ? AND status = 'pending_payment'").run(orderId);
      d.prepare("UPDATE payment_attempts SET status = 'error' WHERE merchant_tx_id = ?").run(merchantTxId);
    });
    return { ok: false, error: "We couldn’t start the payment. Nothing was charged. Please try again in a moment." };
  }
}

/** Retry payment for a failed/cancelled/expired order (re-reserves stock). */
export async function retryPayment(ref: string, accessKey: string, method?: string): Promise<CreateResult> {
  const r = tx((d) => {
    sweepExpired(d);
    const o = getOrder(ref, d);
    if (!o || !safeEqual(o.access_key, accessKey)) return { ok: false as const, error: "Order not found." };
    if (!RETRYABLE.includes(o.status)) return { ok: false as const, error: "This order can’t be retried." };
    const lines = itemLines(d, o.id);
    // Make sure every item is still for sale.
    if (lines.some((l) => !getVariant(l.sku)))
      return { ok: false as const, error: "An item in this order is no longer available." };
    const conflicts = reserve(d, lines);
    if (conflicts.length)
      return {
        ok: false as const,
        error: "Sorry — an item in this order has sold out since you started.",
        problems: conflicts.map((c) => ({ kind: "stock" as const, sku: c.sku, available: c.available })),
      };
    d.prepare("UPDATE orders SET status = 'pending_payment', stock_held = 1, reserved_until = ? WHERE id = ?").run(
      sqlNow(store.reservationMinutes),
      o.id,
    );
    return { ok: true as const, o };
  });
  if (!r.ok) return r;
  // Retry with the method used last time if it's still offered, else the default.
  const last = db().prepare("SELECT provider FROM payment_attempts WHERE order_id = ? ORDER BY id DESC LIMIT 1").get(r.o.id) as
    | { provider: string }
    | undefined;
  const provider = (method && providerById(method)) || (last && providerById(last.provider)) || activeProvider();
  if (!provider) return { ok: false, error: "Checkout is not open yet." };
  return startAttempt(provider, r.o.id, r.o.ref, r.o.access_key, r.o.total_minor, r.o.currency);
}

/** The customer's order page for a provider checkout id (PayPal's order id), if we started it. */
export function orderLinkForCheckout(provider: string, checkoutId: string): string | null {
  const row = db()
    .prepare(
      "SELECT o.ref, o.access_key FROM payment_attempts a JOIN orders o ON o.id = a.order_id WHERE a.provider = ? AND a.checkout_id = ?",
    )
    .get(provider, checkoutId) as { ref: string; access_key: string } | undefined;
  return row ? `/order/${row.ref}?k=${row.access_key}` : null;
}

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export type ApplyOutcome = { duplicate: boolean; orderRef: string | null; accessKey: string | null; status: OrderStatus | null };

/**
 * Apply a verified payment result. Idempotent: the same notification delivered
 * twice (redirect + webhook, or provider retries) changes state once.
 */
export function applyPaymentResult(provider: string, r: ParsedResult, raw: Record<string, string>): ApplyOutcome {
  return tx((d) => {
    const attempt = d
      .prepare("SELECT order_id FROM payment_attempts WHERE merchant_tx_id = ? AND provider = ?")
      .get(r.merchantTxId, provider) as { order_id: number } | undefined;
    const order = attempt ? (d.prepare("SELECT * FROM orders WHERE id = ?").get(attempt.order_id) as OrderRow) : null;

    const ins = d
      .prepare(
        "INSERT OR IGNORE INTO payment_events (provider, event_key, order_id, outcome, payload_json) VALUES (?, ?, ?, ?, ?)",
      )
      .run(provider, r.eventKey, order?.id ?? null, r.outcome, JSON.stringify(raw));
    const base = { orderRef: order?.ref ?? null, accessKey: order?.access_key ?? null };
    if (Number(ins.changes) === 0) return { duplicate: true, ...base, status: order?.status ?? null };
    if (!order) return { duplicate: false, ...base, status: null };

    d.prepare("UPDATE payment_attempts SET status = ?, result_code = ? WHERE merchant_tx_id = ?").run(
      r.outcome,
      r.code,
      r.merchantTxId,
    );

    const setStatus = (s: OrderStatus, extra = "") =>
      d.prepare(`UPDATE orders SET status = ?${extra} WHERE id = ?`).run(s, order.id);
    const addNote = (n: string) =>
      d.prepare("UPDATE orders SET note = trim(coalesce(note, '') || char(10) || ?) WHERE id = ?").run(n, order.id);

    const alreadyPaid = ["paid", "fulfilled", "paid_stock_conflict"].includes(order.status);

    if (r.outcome === "paid" || r.outcome === "review") {
      if (alreadyPaid) {
        // A second successful payment for an already-paid order (e.g. an old
        // attempt completed after a retry). Flag it for a refund.
        addNote(`Second successful payment ${r.merchantTxId} (${r.code}). Refund it in the ${provider === "paypal" ? "PayPal" : "Peach"} dashboard.`);
        setStatus("needs_review");
        return { duplicate: false, ...base, status: "needs_review" as OrderStatus };
      }
      if (r.amountMinor !== order.total_minor || (r.currency && r.currency !== order.currency)) {
        addNote(`Amount mismatch: paid ${r.amountMinor} ${r.currency}, expected ${order.total_minor} ${order.currency}.`);
        if (order.stock_held) release(d, itemLines(d, order.id));
        setStatus("needs_review", ", stock_held = 0");
        return { duplicate: false, ...base, status: "needs_review" as OrderStatus };
      }
      let status: OrderStatus = r.outcome === "review" ? "needs_review" : "paid";
      if (r.outcome === "review") addNote(`Provider flagged payment for manual review (${r.code}).`);
      if (order.stock_held) commitReserved(d, itemLines(d, order.id));
      else if (!takeUnreserved(d, itemLines(d, order.id))) {
        status = "paid_stock_conflict";
        addNote("Paid after the stock hold expired and the item sold out. Restock or refund.");
      }
      d.prepare("UPDATE orders SET status = ?, stock_held = 0, paid_at = datetime('now') WHERE id = ?").run(status, order.id);
      enqueueOrderEmail(d, order.id, "order_confirmation");
      return { duplicate: false, ...base, status };
    }

    if (r.outcome === "failed" || r.outcome === "cancelled") {
      // Only the latest attempt may move a pending order to failed/cancelled.
      const latest = d
        .prepare("SELECT merchant_tx_id FROM payment_attempts WHERE order_id = ? ORDER BY id DESC LIMIT 1")
        .get(order.id) as { merchant_tx_id: string };
      if (order.status === "pending_payment" && latest.merchant_tx_id === r.merchantTxId) {
        if (order.stock_held) release(d, itemLines(d, order.id));
        const s: OrderStatus = r.outcome === "cancelled" ? "cancelled" : "payment_failed";
        setStatus(s, ", stock_held = 0");
        return { duplicate: false, ...base, status: s };
      }
    }
    return { duplicate: false, ...base, status: order.status };
  });
}

/** Admin: mark shipped. */
export function markFulfilled(ref: string, tracking: string | null) {
  return tx((d) => {
    const o = getOrder(ref, d);
    if (!o) throw new Error("Order not found");
    if (!["paid", "paid_stock_conflict", "needs_review"].includes(o.status))
      throw new Error(`Cannot fulfil an order with status ${o.status}`);
    d.prepare("UPDATE orders SET status = 'fulfilled', tracking = ?, fulfilled_at = datetime('now') WHERE id = ?").run(
      tracking || null,
      o.id,
    );
    enqueueOrderEmail(d, o.id, "order_shipped");
  });
}

export function listOrders(filter: "open" | "all" = "open"): OrderRow[] {
  const d = db();
  tx((dd) => sweepExpired(dd));
  const where =
    filter === "open" ? "WHERE status IN ('paid','needs_review','paid_stock_conflict','pending_payment')" : "";
  return d.prepare(`SELECT * FROM orders ${where} ORDER BY id DESC LIMIT 500`).all() as OrderRow[];
}
