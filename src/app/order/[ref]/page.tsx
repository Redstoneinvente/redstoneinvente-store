import { countryNames } from "@/config/shipping";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { store } from "@/config/store";
import { DeviceArt } from "@/components/device-art";
import { getVariant } from "@/lib/catalog";
import { formatMoney } from "@/lib/money";
import { getItems, getOrder, RETRYABLE, safeEqual, sweepExpired, type OrderStatus } from "@/lib/orders";
import { tx } from "@/lib/db";
import { ClearCartOnPaid, RetryButton } from "./client";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

const COPY: Record<OrderStatus, { title: string; body: string }> = {
  pending_payment: { title: "Waiting for payment confirmation", body: "If you’ve just paid, confirmation can take a moment. Refresh this page shortly." },
  paid: { title: "Thank you. Your order is confirmed.", body: "We’ve received your payment. A confirmation email is on its way, and we’ll email again when it ships." },
  fulfilled: { title: "Your order has shipped.", body: "It’s on its way." },
  payment_failed: { title: "Payment didn’t go through.", body: "Nothing was charged. You can try again; your items are held while you do." },
  cancelled: { title: "Payment cancelled.", body: "Nothing was charged. You can try again whenever you’re ready." },
  expired: { title: "This checkout expired.", body: "The payment wasn’t completed in time, so we released the stock. You can try again if it’s still available." },
  payment_error: { title: "We couldn’t start the payment.", body: "Nothing was charged. Please try again." },
  needs_review: { title: "We’re checking your payment.", body: "Your payment needs a quick manual check. We’ll be in touch by email; there’s nothing you need to do." },
  paid_stock_conflict: { title: "Thank you. Your payment was received.", body: "Your payment arrived just after the item sold out. We’ll contact you by email to arrange a restock date or a full refund." },
};

export default async function OrderPage({ params, searchParams }: PageProps<"/order/[ref]">) {
  const { ref } = await params;
  const k = (await searchParams).k;
  tx((d) => sweepExpired(d));
  const o = getOrder(ref);
  if (!o || typeof k !== "string" || !safeEqual(o.access_key, k)) notFound();
  const items = getItems(o.id);
  const addr = JSON.parse(o.address_json);
  const c = COPY[o.status];
  const email = store.contactEmail();
  const paid = ["paid", "fulfilled", "paid_stock_conflict", "needs_review"].includes(o.status);

  return (
    <div className="wrap" style={{ paddingBottom: 96 }}>
      <ClearCartOnPaid paid={paid} />
      <header className="page-head stack" style={{ maxWidth: 760 }}>
        <p className="small muted">Order {o.ref}{o.test ? " · TEST ORDER" : ""}</p>
        <h1 style={{ fontSize: "clamp(30px,4vw,46px)" }}>{c.title}</h1>
        <p className="lede" style={{ maxWidth: "52ch" }}>{c.body}</p>
        {o.status === "fulfilled" && o.tracking && <p>Tracking: <strong>{o.tracking}</strong></p>}
        {RETRYABLE.includes(o.status) && <RetryButton refId={o.ref} k={k} />}
      </header>

      <div className="cart">
        <section aria-label="Items">
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {items.map((i) => {
              const v = getVariant(i.sku);
              return (
                <li key={i.sku} className="line">
                  <div className="line-art">{v && <DeviceArt device={v.device} mode="render" tone={v.tone} />}</div>
                  <div>
                    <div className="line-device">For {i.device}</div>
                    <div>{i.qty} × {i.design} skin — {i.colorway}</div>
                    <div className="small muted mono">{i.sku}</div>
                    <div className="line-meta"><span /> <strong className="nowrap">{formatMoney(i.unit_minor * i.qty, i.currency)}</strong></div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="small" style={{ marginTop: 14 }}>
            Not the right phone model? {email ? <>Email <a href={`mailto:${email}?subject=Order ${o.ref}`}>{email}</a> straight away</> : <Link href="/support#contact">Contact us</Link>} with your order number.
          </p>
        </section>
        <aside className="summary panel stack" aria-label="Order summary">
          <div className="totals">
            <div><span>Subtotal</span><span>{formatMoney(o.subtotal_minor, o.currency)}</span></div>
            <div><span>Shipping · {o.shipping_label}</span><span>{formatMoney(o.shipping_minor, o.currency)}</span></div>
            {o.tax_minor > 0 && <div><span>{store.tax.label}</span><span>{formatMoney(o.tax_minor, o.currency)}</span></div>}
            <div className="grand"><span>Total</span><span>{formatMoney(o.total_minor, o.currency)}</span></div>
          </div>
          <hr className="rule" />
          <div className="small">
            <strong>Shipping to</strong>
            <br />
            {[o.name, addr.line1, addr.line2, addr.city, addr.region, addr.postcode, countryNames[addr.country] ?? addr.country].filter(Boolean).map((x: string) => <span key={x}>{x}<br /></span>)}
          </div>
          <p className="small muted">Confirmation sent to {o.email}. Keep this page’s link to check your order.</p>
        </aside>
      </div>
    </div>
  );
}
