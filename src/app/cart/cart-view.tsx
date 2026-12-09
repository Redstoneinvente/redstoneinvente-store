"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { quoteCart, type CartQuote } from "@/app/actions";
import { useCart } from "@/components/cart";
import { DeviceArt } from "@/components/device-art";
import type { DeviceId } from "@/config/catalog";
import { formatMoney } from "@/lib/money";
import { STATIC_PREVIEW } from "@/lib/base";

export function useQuote(country: string | null, rate: string | null) {
  const { lines, ready } = useCart();
  const [q, setQ] = useState<CartQuote | null>(null);
  const [, start] = useTransition();
  const key = JSON.stringify(lines) + country + rate;
  useEffect(() => {
    if (!ready || STATIC_PREVIEW) return;
    let live = true;
    start(async () => {
      const r = await quoteCart(lines, country, rate);
      if (live) setQ(r);
    });
    return () => {
      live = false;
    };
  }, [key, ready]);
  return q;
}

export function Totals({ q, showShipping = true }: { q: CartQuote; showShipping?: boolean }) {
  const t = q.quote;
  return (
    <div className="totals">
      <div><span>Subtotal</span><span>{formatMoney(t.subtotal)}</span></div>
      {showShipping && (
        <div>
          <span>Shipping{t.shipping ? ` · ${t.shipping.label}` : ""}</span>
          <span>{t.shipping ? formatMoney(t.shipping.amount) : "—"}</span>
        </div>
      )}
      {t.taxLabel && <div><span>{t.taxLabel}</span><span>{formatMoney(t.tax)}</span></div>}
      <div className="grand">
        <span>Total</span>
        <span>{formatMoney(showShipping && t.shipping ? t.total : t.subtotal)}</span>
      </div>
      {(t.lines.some((l) => l.testPrice) || t.shipping?.test) && <p className="small muted">Includes test prices.</p>}
    </div>
  );
}

export function CartView() {
  const { lines, ready, setQty, remove } = useCart();
  const [country, setCountry] = useState<string>("MU");
  const q = useQuote(country, null);

  if (STATIC_PREVIEW && ready && lines.length > 0)
    return (
      <div className="stack-l" style={{ padding: "24px 0 96px" }}>
        <p className="lede">
          {lines.reduce((n, l) => n + l.qty, 0)} item{lines.reduce((n, l) => n + l.qty, 0) === 1 ? "" : "s"} in your cart.
        </p>
        <p className="alert alert-info">
          This is a static preview. Prices, shipping and checkout are worked out by the store’s server, which isn’t
          running here.
        </p>
        <div><Link className="btn btn-ghost" href="/shop">Keep browsing</Link></div>
      </div>
    );

  if (!ready || (lines.length > 0 && !q))
    return <p className="muted" aria-live="polite" style={{ padding: "40px 0" }}>Loading your cart…</p>;

  if (lines.length === 0)
    return (
      <div className="stack-l" style={{ padding: "24px 0 96px" }}>
        <p className="lede">Your cart is empty.</p>
        <div><Link className="btn" href="/shop">Shop Xperia skins</Link></div>
      </div>
    );

  const problems = q!.lines.filter((l) => l.problem);
  const t = q!.quote;
  return (
    <div className="cart">
      <section aria-label="Items">
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {q!.lines.map((l) => (
            <li key={l.sku} className="line">
              <div className="line-art">
                {l.deviceId && <DeviceArt device={l.deviceId as DeviceId} mode="render" tone={l.tone} />}
              </div>
              <div>
                <div className="line-device">For {l.device}</div>
                <Link href={l.href}>{l.title}</Link>
                <div className="small muted mono">{l.sku}</div>
                {l.problem && <p className="err" role="alert">{l.problem}</p>}
                <div className="line-meta">
                  <div className="qty" role="group" aria-label={`Quantity for ${l.title}, ${l.device}`}>
                    <button type="button" onClick={() => setQty(l.sku, l.qty - 1)} disabled={l.qty <= 1} aria-label="Decrease quantity">−</button>
                    <span aria-live="polite">{l.qty}</span>
                    <button type="button" onClick={() => setQty(l.sku, l.qty + 1)} disabled={l.qty >= Math.min(10, l.available)} aria-label="Increase quantity">+</button>
                  </div>
                  <span className="nowrap" style={{ fontWeight: 600 }}>{l.unit != null ? formatMoney(l.unit * l.qty) : "—"}</span>
                </div>
                <button type="button" className="linkbtn" onClick={() => remove(l.sku)}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
        <p className="small muted" style={{ marginTop: 14 }}>
          Check that each skin says your exact phone model. <Link href="/support#fit">How to check</Link>
        </p>
      </section>

      <aside className="summary panel stack" aria-label="Order summary">
        <h2 style={{ fontSize: 22 }}>Summary</h2>
        <div className="field">
          <label htmlFor="ship-country">Shipping to</label>
          <select id="ship-country" className="input" value={country} onChange={(e) => setCountry(e.target.value)}>
            {q!.countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            {q!.countries.length === 0 && <option value="">No destinations yet</option>}
          </select>
        </div>
        {t.options.length > 0 && (
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            {t.options.map((o) => (
              <li key={o.id}>{o.label}: {formatMoney(o.amount)}{o.estimate ? `, ${o.estimate}` : ""}</li>
            ))}
          </ul>
        )}
        {t.noShipping && <p className="alert">We can’t ship this cart to that country yet.</p>}
        <Totals q={q!} />
        {problems.length > 0 && <p className="alert" role="alert">Remove or adjust the items marked above to continue.</p>}
        {!q!.checkout.open && <p className="alert alert-info">{q!.checkout.reason}</p>}
        {q!.checkout.open && problems.length === 0 && !t.noShipping ? (
          <Link className="btn btn-block" href={`/checkout?country=${country}`}>Checkout</Link>
        ) : (
          <button className="btn btn-block" disabled>Checkout</button>
        )}
        <p className="small muted">Guest checkout. You pay on our payment provider’s secure page.</p>
      </aside>
    </div>
  );
}
