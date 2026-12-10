import { beforeEach, describe, expect, it } from "vitest";

process.env.DEPLOY_ENV = "local";
process.env.PAYMENTS_MODE = "simulator";
process.env.DATABASE_PATH = ":memory:";

const { closeDb, db } = await import("@/lib/db");
const { setOnHand, stockLevels } = await import("@/lib/inventory");
const { placeOrder, applyPaymentResult, getOrder, retryPayment, sweepExpired, getItems } = await import("@/lib/orders");
const { simulatorResult, simulatorProvider } = await import("@/lib/payments/simulator");
const { signParams, verifyParams, classifyResultCode } = await import("@/lib/payments/signature");
const { buildQuote } = await import("@/lib/quote");
const { TEST_MODE_PRICE_MINOR } = await import("@/config/catalog");

const customer = {
  email: "test@example.com",
  name: "Test Buyer",
  phone: "+230 5000 0000",
  address: { line1: "1 Test Street", city: "Port Louis", country: "MU" },
};
const DARK = "RI-X1VI-PRT-DRK";
const RED = "RI-X1VIII-PRT-DRK"; // a sellable variant held at zero stock

/** Parse a simulator result the way the return route does. */
async function sim(params: Record<string, string>) {
  const r = await simulatorProvider().parseResult({ kind: "return", params, json: null, headers: new Headers() });
  return r === "ignore" ? null : r;
}

async function pay(ref: string, action: "approve" | "decline" | "cancel", n = 1) {
  const o = getOrder(ref)!;
  const tx = `${ref.replace("-", "")}A${n}`;
  const raw = simulatorResult(tx, `simco_${tx}`, o.total_minor, o.currency, action);
  return applyPaymentResult("simulator", (await sim(raw))!, raw);
}

beforeEach(() => {
  closeDb();
  db();
  setOnHand(DARK, 3);
  setOnHand(RED, 0);
});

describe("signature", () => {
  it("signs sorted key+value pairs and verifies", () => {
    const p = { b: "2", a: "1", "result.code": "000.000.000" };
    const sig = signParams(p, "secret");
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
    expect(verifyParams({ ...p, signature: sig }, "secret")).toBe(true);
    expect(verifyParams({ ...p, a: "9", signature: sig }, "secret")).toBe(false);
    expect(verifyParams({ ...p, signature: sig }, "other")).toBe(false);
  });
  it("classifies result codes", () => {
    expect(classifyResultCode("000.000.000")).toBe("paid");
    expect(classifyResultCode("000.100.110")).toBe("paid");
    expect(classifyResultCode("000.200.000")).toBe("pending");
    expect(classifyResultCode("100.396.101")).toBe("cancelled");
    expect(classifyResultCode("800.100.151")).toBe("failed");
  });
});

describe("quote", () => {
  it("uses server prices, test price in local env, and flags concept designs", () => {
    const q = buildQuote(
      [{ sku: DARK, qty: 2 }, { sku: "RI-X1VI-SHT-CHR", qty: 1 }, { sku: "NOPE", qty: 1 }],
      "MU",
      null,
      () => 5,
    );
    expect(q.lines).toHaveLength(1);
    expect(q.lines[0].unit).toBe(TEST_MODE_PRICE_MINOR);
    expect(q.lines[0].device).toBe("Sony Xperia 1 VI");
    expect(q.problems.map((p) => p.kind).sort()).toEqual(["unavailable", "unknown"]);
    expect(q.shipping?.id).toBe("mu-standard");
    expect(q.total).toBe(TEST_MODE_PRICE_MINOR * 2 + q.shipping!.amount);
  });
  it("reports insufficient stock", () => {
    const q = buildQuote([{ sku: DARK, qty: 4 }], "MU", null, () => 3);
    expect(q.problems).toEqual([{ kind: "stock", sku: DARK, available: 3 }]);
  });
  it("offers no shipping to unsupported countries", () => {
    const q = buildQuote([{ sku: DARK, qty: 1 }], "BR", null, () => 3);
    expect(q.noShipping).toBe(true);
  });
});

describe("orders", () => {
  it("reserves stock, commits on payment, ignores duplicate notifications", async () => {
    const r = await placeOrder([{ sku: DARK, qty: 2 }], customer, "mu-standard");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.redirectUrl).toMatch(/^\/dev\/pay\//);
    expect(stockLevels()[DARK]).toMatchObject({ onHand: 3, reserved: 2, available: 1 });

    const first = await pay(r.ref, "approve");
    expect(first.status).toBe("paid");
    const dup = await pay(r.ref, "approve");
    expect(dup.duplicate).toBe(true);
    expect(stockLevels()[DARK]).toMatchObject({ onHand: 1, reserved: 0 });
    expect(getItems(getOrder(r.ref)!.id)[0]).toMatchObject({ sku: DARK, device: "Sony Xperia 1 VI", qty: 2 });
    const mails = db().prepare("SELECT COUNT(*) n FROM outbox").get() as { n: number };
    expect(mails.n).toBe(1);
  });

  it("refuses out-of-stock items without creating an order", async () => {
    const r = await placeOrder([{ sku: RED, qty: 1 }], customer, "mu-standard");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems?.[0]).toMatchObject({ kind: "stock", sku: RED });
    expect((db().prepare("SELECT COUNT(*) n FROM orders").get() as { n: number }).n).toBe(0);
  });

  it("prevents overselling across concurrent checkouts", async () => {
    const a = await placeOrder([{ sku: DARK, qty: 2 }], customer, "mu-standard");
    const b = await placeOrder([{ sku: DARK, qty: 2 }], customer, "mu-standard");
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(false);
  });

  it("releases stock on decline, and retry re-reserves", async () => {
    const r = await placeOrder([{ sku: DARK, qty: 1 }], customer, "mu-standard");
    if (!r.ok) throw new Error(r.error);
    expect((await pay(r.ref, "decline")).status).toBe("payment_failed");
    expect(stockLevels()[DARK].reserved).toBe(0);
    const again = await retryPayment(r.ref, r.accessKey);
    expect(again.ok).toBe(true);
    expect(stockLevels()[DARK].reserved).toBe(1);
    expect((await pay(r.ref, "cancel", 2)).status).toBe("cancelled");
    expect(stockLevels()[DARK].reserved).toBe(0);
    await retryPayment(r.ref, r.accessKey);
    expect((await pay(r.ref, "approve", 3)).status).toBe("paid");
    expect(stockLevels()[DARK]).toMatchObject({ onHand: 2, reserved: 0 });
  });

  it("a stale attempt's failure does not cancel a newer attempt", async () => {
    const r = await placeOrder([{ sku: DARK, qty: 1 }], customer, "mu-standard");
    if (!r.ok) throw new Error(r.error);
    await pay(r.ref, "cancel", 1);
    await retryPayment(r.ref, r.accessKey);
    // attempt 1 sends a late decline
    const o = getOrder(r.ref)!;
    const tx = `${r.ref.replace("-", "")}A1`;
    const raw = simulatorResult(tx, `x_${tx}`, o.total_minor, "USD", "decline");
    applyPaymentResult("simulator", (await sim(raw))!, raw);
    expect(getOrder(r.ref)!.status).toBe("pending_payment");
  });

  it("expires abandoned checkouts and handles a late payment", async () => {
    const r = await placeOrder([{ sku: DARK, qty: 3 }], customer, "mu-standard");
    if (!r.ok) throw new Error(r.error);
    db().prepare("UPDATE orders SET reserved_until = '2000-01-01 00:00:00'").run();
    sweepExpired(db());
    expect(getOrder(r.ref)!.status).toBe("expired");
    expect(stockLevels()[DARK].reserved).toBe(0);
    // Someone else buys the stock, then the late payment arrives.
    const other = await placeOrder([{ sku: DARK, qty: 3 }], customer, "mu-standard");
    if (!other.ok) throw new Error(other.error);
    await pay(other.ref, "approve");
    expect((await pay(r.ref, "approve")).status).toBe("paid_stock_conflict");
    expect(stockLevels()[DARK].onHand).toBe(0);
  });

  it("flags amount mismatches and rejects bad signatures", async () => {
    const r = await placeOrder([{ sku: DARK, qty: 1 }], customer, "mu-standard");
    if (!r.ok) throw new Error(r.error);
    const tx = `${r.ref.replace("-", "")}A1`;
    const raw = simulatorResult(tx, `simco_${tx}`, 100, "USD", "approve");
    expect(await sim({ ...raw, amount: "1.01" })).toBeNull();
    expect(applyPaymentResult("simulator", (await sim(raw))!, raw).status).toBe("needs_review");
    expect(stockLevels()[DARK].reserved).toBe(0);
  });
});
