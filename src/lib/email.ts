import { countryNames } from "@/config/shipping";
import type { DatabaseSync } from "node:sqlite";
import { store } from "@/config/store";
import { db } from "./db";
import { isProduction, siteUrl } from "./env";
import { formatMoney } from "./money";

type Kind = "order_confirmation" | "order_shipped";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Render an order email and put it in the outbox (once per order and kind).
 * Nothing is sent from here; see flushOutbox().
 */
export function enqueueOrderEmail(d: DatabaseSync, orderId: number, kind: Kind) {
  const o = d.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as Record<string, any>;
  const items = d.prepare("SELECT * FROM order_items WHERE order_id = ?").all(orderId) as Record<string, any>[];
  const link = `${siteUrl()}/order/${o.ref}?k=${o.access_key}`;
  const addr = JSON.parse(o.address_json);
  const testTag = o.test ? "[TEST] " : "";

  const subject =
    kind === "order_confirmation"
      ? `${testTag}Redstoneinvente order ${o.ref} confirmed`
      : `${testTag}Your Redstoneinvente order ${o.ref} has shipped`;

  const itemLines = items.map(
    (i) => `${i.qty} × ${i.design} skin — ${i.colorway}\n    For: ${i.device}\n    SKU ${i.sku} · ${formatMoney(i.unit_minor * i.qty, i.currency)}`,
  );
  const intro =
    kind === "order_confirmation"
      ? `Thanks, ${o.name}. We’ve received your payment for order ${o.ref}.`
      : `Good news, ${o.name}: order ${o.ref} is on its way.${o.tracking ? `\nTracking: ${o.tracking}` : ""}`;

  const text = [
    intro,
    "",
    "Please check the phone model below matches yours. If it doesn’t, reply to this email straight away.",
    "",
    ...itemLines,
    "",
    `Subtotal: ${formatMoney(o.subtotal_minor, o.currency)}`,
    `Shipping (${o.shipping_label}): ${formatMoney(o.shipping_minor, o.currency)}`,
    ...(o.tax_minor ? [`${store.tax.label}: ${formatMoney(o.tax_minor, o.currency)}`] : []),
    `Total: ${formatMoney(o.total_minor, o.currency)}`,
    "",
    "Shipping to:",
    [o.name, addr.line1, addr.line2, addr.city, addr.region, addr.postcode, countryNames[addr.country] ?? addr.country].filter(Boolean).join("\n"),
    "",
    `Order status: ${link}`,
    "",
    "Redstoneinvente — precision-cut vinyl skins for Sony Xperia.",
    store.legal.trademark,
  ].join("\n");

  const html = `<!doctype html><html><body style="margin:0;background:#f4f2ee;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#151515">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<p style="font-weight:600;letter-spacing:-0.01em;font-size:18px;margin:0 0 24px">Redstoneinvente</p>
<p style="font-size:16px;line-height:1.5">${esc(intro).replace(/\n/g, "<br>")}</p>
<p style="font-size:14px;line-height:1.5;background:#fff;border-left:3px solid #b3261e;padding:12px 14px">Please check the phone model below matches yours. If it doesn’t, reply to this email straight away.</p>
<table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0">${items
    .map(
      (i) => `<tr><td style="padding:10px 0;border-bottom:1px solid #ddd"><strong>${esc(i.device)}</strong><br>${i.qty} × ${esc(i.design)} skin — ${esc(i.colorway)}<br><span style="color:#666">SKU ${esc(i.sku)}</span></td><td style="padding:10px 0;border-bottom:1px solid #ddd;text-align:right;white-space:nowrap">${formatMoney(i.unit_minor * i.qty, i.currency)}</td></tr>`,
    )
    .join("")}
<tr><td style="padding:6px 0">Shipping — ${esc(o.shipping_label)}</td><td style="text-align:right">${formatMoney(o.shipping_minor, o.currency)}</td></tr>
${o.tax_minor ? `<tr><td style="padding:6px 0">${esc(store.tax.label)}</td><td style="text-align:right">${formatMoney(o.tax_minor, o.currency)}</td></tr>` : ""}
<tr><td style="padding:6px 0;font-weight:600">Total</td><td style="text-align:right;font-weight:600">${formatMoney(o.total_minor, o.currency)}</td></tr></table>
<p style="font-size:14px"><a href="${esc(link)}" style="color:#151515">View your order</a></p>
<p style="font-size:12px;color:#666;line-height:1.5;margin-top:32px">${esc(store.legal.trademark)}</p>
</div></body></html>`;

  d.prepare(
    "INSERT OR IGNORE INTO outbox (kind, order_id, to_email, subject, text_body, html_body) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(kind, orderId, o.email, subject, text, html);
}

export function emailSendingEnabled(): boolean {
  return (
    isProduction() &&
    process.env.EMAIL_SENDING_ENABLED === "true" &&
    !!process.env.RESEND_API_KEY &&
    !!process.env.EMAIL_FROM
  );
}

/**
 * Send queued emails via Resend (https://resend.com/docs/api-reference/emails/send-email).
 * Only runs in production with EMAIL_SENDING_ENABLED=true. Otherwise emails
 * stay queued and can be read in /admin/outbox.
 */
export async function flushOutbox(): Promise<void> {
  if (!emailSendingEnabled()) return;
  const rows = db().prepare("SELECT * FROM outbox WHERE status = 'queued' ORDER BY id LIMIT 20").all() as Record<string, any>[];
  for (const m of rows) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `outbox-${m.id}`,
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [m.to_email],
          reply_to: store.contactEmail() ?? undefined,
          subject: m.subject,
          text: m.text_body,
          html: m.html_body,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
      db().prepare("UPDATE outbox SET status = 'sent', sent_at = datetime('now'), error = NULL WHERE id = ?").run(m.id);
    } catch (e) {
      db().prepare("UPDATE outbox SET error = ? WHERE id = ?").run(String(e), m.id);
    }
  }
}
