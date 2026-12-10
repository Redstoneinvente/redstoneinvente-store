"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { startCheckout, type CheckoutState } from "@/app/actions";
import { useCart } from "@/components/cart";
import { formatMoney } from "@/lib/money";
import { Totals, useQuote } from "../cart/cart-view";

function Field({
  name,
  label,
  err,
  hint,
  ...rest
}: { name: string; label: string; err?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label htmlFor={`f-${name}`}>{label}</label>
      <input id={`f-${name}`} name={name} className="input" aria-invalid={err ? true : undefined} aria-describedby={err ? `e-${name}` : hint ? `h-${name}` : undefined} {...rest} />
      {hint && !err && <span id={`h-${name}`} className="hint">{hint}</span>}
      {err && <span id={`e-${name}`} className="err">{err}</span>}
    </div>
  );
}

export function CheckoutForm({ initialCountry }: { initialCountry: string }) {
  const { lines, ready } = useCart();
  const [country, setCountry] = useState(initialCountry);
  const [rate, setRate] = useState<string | null>(null);
  const [method, setMethod] = useState<string | null>(null);
  const q = useQuote(country, rate);
  const [state, setState] = useState<CheckoutState>(null);
  const [pending, start] = useTransition();
  const errs = state && !state.ok ? state.fields ?? {} : {};

  if (!ready || !q) return <p className="muted" style={{ padding: "40px 0" }}>Loading…</p>;
  if (lines.length === 0)
    return (
      <div className="stack" style={{ paddingBottom: 96 }}>
        <p className="lede">Your cart is empty.</p>
        <div><Link className="btn" href="/shop">Shop Xperia skins</Link></div>
      </div>
    );

  const t = q.quote;
  const blocked = !q.checkout.open || q.lines.some((l) => l.problem) || t.noShipping;
  const devicesInCart = [...new Set(q.lines.map((l) => l.device))];
  const chosen = q.methods.find((m) => m.id === method) ?? q.methods[0] ?? null;

  const submit = (fd: FormData) => {
    start(async () => {
      const r = await startCheckout(lines, fd);
      setState(r);
      if (r?.ok) window.location.assign(r.redirectUrl);
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  return (
    <form action={submit} className="cart" noValidate>
      <div className="stack-l">
        {state && !state.ok && (
          <div className="alert" role="alert">
            {state.error}
            {state.changed && <> <Link href="/cart">Review your cart</Link></>}
          </div>
        )}
        {!q.checkout.open && <p className="alert alert-info">{q.checkout.reason}</p>}

        <fieldset className="form" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend><h2 style={{ fontSize: 22, marginBottom: 12 }}>Contact</h2></legend>
          <Field name="email" label="Email" type="email" autoComplete="email" required err={errs.email} hint="For your order confirmation." />
          <Field name="phone" label="Phone" type="tel" autoComplete="tel" required err={errs.phone} hint="For the courier, if needed." />
        </fieldset>

        <fieldset className="form" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend><h2 style={{ fontSize: 22, marginBottom: 12 }}>Shipping address</h2></legend>
          <Field name="name" label="Full name" autoComplete="name" required err={errs.name} />
          <div className="field">
            <label htmlFor="f-country">Country</label>
            <select id="f-country" name="country" className="input" value={country} onChange={(e) => { setCountry(e.target.value); setRate(null); }} autoComplete="country">
              {q.countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </div>
          <Field name="line1" label="Address" autoComplete="address-line1" required err={errs.line1} />
          <Field name="line2" label="Apartment, building (optional)" autoComplete="address-line2" />
          <div className="row2">
            <Field name="city" label="Town or city" autoComplete="address-level2" required err={errs.city} />
            <Field name="postcode" label="Postcode (optional)" autoComplete="postal-code" />
          </div>
          <Field name="region" label="District or region (optional)" autoComplete="address-level1" />
        </fieldset>

        <fieldset className="form" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend><h2 style={{ fontSize: 22, marginBottom: 12 }}>Shipping</h2></legend>
          {t.noShipping && <p className="alert">We can’t ship to this country yet.</p>}
          {t.options.map((o) => (
            <label key={o.id} className="radio-card">
              <input type="radio" name="rate" value={o.id} checked={t.shipping?.id === o.id} onChange={() => setRate(o.id)} />
              <span style={{ flex: 1 }}>
                <strong>{o.label}</strong>
                <br />
                <span className="small muted">{[o.estimate, o.tracked ? "Tracked" : null].filter(Boolean).join(" · ") || " "}</span>
              </span>
              <strong className="nowrap">{formatMoney(o.amount)}{o.test && <span className="small muted"> test</span>}</strong>
            </label>
          ))}
          {errs.rate && <span className="err">{errs.rate}</span>}
        </fieldset>

        {q.methods.length > 0 && (
          <fieldset className="form" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend><h2 style={{ fontSize: 22, marginBottom: 12 }}>Payment</h2></legend>
            {q.methods.length === 1 ? (
              <input type="hidden" name="method" value={q.methods[0].id} />
            ) : (
              q.methods.map((m) => (
                <label key={m.id} className="radio-card">
                  <input type="radio" name="method" value={m.id} checked={chosen?.id === m.id} onChange={() => setMethod(m.id)} />
                  <span style={{ flex: 1 }}>
                    <strong>{m.label}</strong>
                    <br />
                    <span className="small muted">
                      {m.id === "paypal" ? "Pay with your PayPal account, or a card through PayPal." : "Debit or credit card on our payment provider’s secure page."}
                    </span>
                  </span>
                </label>
              ))
            )}
            {q.methods.length === 1 && <p className="small muted">You’ll pay with {q.methods[0].label}.</p>}
          </fieldset>
        )}
      </div>

      <aside className="summary panel stack" aria-label="Order summary">
        <h2 style={{ fontSize: 22 }}>Your order</h2>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
          {q.lines.map((l) => (
            <li key={l.sku} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <span>
                <strong>For {l.device}</strong>
                <br />
                {l.qty} × {l.title}
                {l.problem && <><br /><span className="err">{l.problem}</span></>}
              </span>
              <span className="nowrap">{l.unit != null ? formatMoney(l.unit * l.qty) : "—"}</span>
            </li>
          ))}
        </ul>
        <hr className="rule" />
        <Totals q={q} />
        <label className="check">
          <input type="checkbox" name="confirmModel" required aria-invalid={errs.confirmModel ? true : undefined} />
          <span>My phone is a <strong>{devicesInCart.join(" / ")}</strong>.</span>
        </label>
        {errs.confirmModel && <span className="err">{errs.confirmModel}</span>}
        <button className="btn btn-block" disabled={blocked || pending}>
          {pending
            ? chosen?.id === "paypal" ? "Opening PayPal…" : "Starting secure payment…"
            : `${chosen?.id === "paypal" ? "Pay with PayPal" : "Pay"} ${t.shipping ? formatMoney(t.total) : ""}`}
        </button>
        <p className="small muted">
          You’ll pay on {chosen?.id === "paypal" ? "PayPal’s" : "our payment provider’s"} secure page and come back here for your confirmation. By paying you agree
          to the <Link href="/policies/terms">terms of sale</Link> and <Link href="/policies/returns">returns policy</Link>.
        </p>
      </aside>
    </form>
  );
}
