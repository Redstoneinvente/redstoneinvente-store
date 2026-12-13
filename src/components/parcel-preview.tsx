"use client";

import { contacts } from "@/config/store";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ShippingEstimate } from "@/lib/storefront";
import { parcel, postage } from "@/lib/parcel";
import { useCart } from "./cart";

const usd = (n: number) => "$" + (n / 100).toFixed(2);
type Product = { sku: string; name: string; price: number; grams: number | null; href: string };
type Props = { shipping: ShippingEstimate[] };

export function ParcelPreview({shipping, items, onAvailable, quote = false}: Props & {
  items: (Parameters<typeof parcel>[0][number] & Partial<Product>)[];
  quote?: boolean;
  onAvailable?: (ok: boolean) => void;
}) {
  const [country, setCountry] = useState("MU");
  useEffect(() => {
    function read() {
      let code = navigator.language.split("-")[1]?.toUpperCase();
      try { code = localStorage.getItem("ri-country") || code; } catch {}
      if (code && (code === "other" || shipping.some(s => s.code === code))) setCountry(code);
    }
    read();
    window.addEventListener("ri-country", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("ri-country", read);
      window.removeEventListener("storage", read);
    };
  }, [shipping]);
  const destination = shipping.find(s => s.code === country);
  useEffect(() => { onAvailable?.(!!destination); }, [destination, onAvailable]);
  const {grams, estimated, subtotal} = parcel(items);
  return <>
    <label className="field">Ship to
      <select className="input" value={country} onChange={e => {
        setCountry(e.target.value);
        try {
          localStorage.setItem("ri-country", e.target.value);
          window.dispatchEvent(new Event("ri-country"));
        } catch {}
      }}>
        {shipping.map(s => <option key={s.code} value={s.code}>{s.country}</option>)}
        <option value="other">Somewhere else</option>
      </select>
    </label>
    <div className="ship-est" aria-live="polite" aria-atomic="true">
      <div className="ship-row"><strong>Items · {estimated ? "≈" : ""}{grams} g packed</strong><strong>{usd(subtotal)}</strong></div>
      {destination ? destination.options.map(o => {
        const cost = postage(o, grams);
        return <div className="ship-row" key={o.label}>
          <span>{o.label}<small>{o.carrier} {o.estimate}</small></span>
          <span className="ship-price">{cost == null ? "Quote required" : <>
            + {usd(cost)}<strong>{usd(subtotal + cost)} total</strong>
          </>}</span>
        </div>;
      }) : <Link href="/support#contact">Ask about delivery to your country</Link>}
      <p className="small muted">USD estimate before taxes. {estimated && "Assumes 10 g per unweighed skin plus one 10 g mailer. "}
        We’ll confirm postage before payment.</p>
    </div>
    {quote && <>
      <a className="btn" href={`mailto:${contacts.support}?subject=Xperia%20skin%20quote&body=${encodeURIComponent([
        "Please confirm availability and postage to " + (destination?.country ?? "[your country]") + ".",
        ...items.map(i => i.qty + " × " + i.name + " (" + i.sku + ")"),
        "Subtotal " + usd(subtotal) + " USD"
      ].join("\n"))}`}>Request a quote by email</a>
      <p className="small muted">Send the prepared email to {contacts.support} for a confirmed total. No payment is taken.</p>
    </>}
  </>;
}

export function BrowserCart({shipping, products}: Props & { products: Product[] }) {
  const {ready, lines, remove, setQty} = useCart();
  const items = products.flatMap(p => {
    const line = lines.find(l => l.sku === p.sku);
    return line ? [{...p, qty: line.qty}] : [];
  });
  useEffect(() => {
    if (!ready) return;
    for (const line of lines) {
      if (!products.some(p => p.sku === line.sku)) remove(line.sku);
    }
  }, [ready, lines, products, remove]);
  if (!ready) return <p role="status">Loading your cart…</p>;
  return <section className="panel stack saved-skins">
    <h2>{items.length ? "Your skins" : "Your cart is empty"}</h2>
    <p className="muted">Saved in this browser. {items.length ? "Adjust quantities and choose a delivery destination." : "Choose a skin to get started."}</p>
    {items.map(i => <div className="saved-line" key={i.sku}>
      <Link href={i.href}>{i.name}</Link>
      <strong>{usd(i.price * i.qty)}</strong>
      <select className="input" aria-label={"Quantity for " + i.name} value={i.qty} onChange={e => setQty(i.sku, Number(e.target.value))}>
        {Array.from({length:10},(_,j) => <option key={j}>{j+1}</option>)}
      </select>
      <button type="button" onClick={() => remove(i.sku)}>Remove</button>
    </div>)}
    {items.length > 0 && <ParcelPreview items={items} shipping={shipping} quote />}
    <Link href="/shop">Browse skins →</Link>
  </section>;
}
