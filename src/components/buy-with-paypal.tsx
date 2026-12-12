"use client";

import { ParcelPreview } from "./parcel-preview";
import { useCart } from "./cart";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import type { ShippingEstimate } from "@/lib/storefront";

const fmt = (minor: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(minor / 100);

/**
 * Serverless buy box: confirm the model, see what shipping to expect, then pay
 * on PayPal through this SKU's payment link. PayPal collects the address,
 * adds shipping for it and records the order.
 */
export function BuyWithPaypal({
  sku, grams,
  url,
  sandbox,
  price,
  deviceName,
  label,
  shipping,
}: {
  sku: string; grams: number | null;
  url: string | null;
  sandbox: boolean;
  price: number;
  deviceName: string;
  label: string;
  shipping: ShippingEstimate[];
}) {
  const id = useId();
  const [available, setAvailable] = useState(false);
  const {lines, add, ready} = useCart();
  const saved = lines.some(l => l.sku === sku);
  const [confirmed, setConfirmed] = useState(false);
  const [nudge, setNudge] = useState(false);

  useEffect(() => setConfirmed(false), [sku]);

  const buy = () => {
    if (!url) return;
    if (!confirmed) return setNudge(true);
    window.location.assign(url);
  };

  return (
    <div className="buybar paypal-buy" data-sku={sku}>
      <ParcelPreview items={[{grams, price, qty: 1}]} shipping={shipping} onAvailable={setAvailable} />
      {saved ? <Link href="/account">Saved · Estimate multiple skins →</Link> :
        <button className="btn btn-ghost" type="button" disabled={!ready} onClick={() => add(sku)}>Save on this device</button>}
      <label className="check">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => {
            setConfirmed(e.target.checked);
            setNudge(false);
          }}
          aria-describedby={nudge ? `${id}-n` : undefined}
        />
        <span>My phone is a <strong>{deviceName}</strong>.</span>
      </label>
      {nudge && <span id={`${id}-n`} className="err" role="alert">Please confirm your phone model first. Each skin fits one model only.</span>}

      {url ? (
        <button type="button" className="btn btn-paypal" onClick={buy} disabled={!available}>
          Buy with PayPal · {fmt(price)}
        </button>
      ) : (
        <button type="button" className="btn" disabled>Checkout opens soon</button>
      )}
      <p className="small muted">
        {url
          ? `${label}. You’ll pay on PayPal’s secure page and get a receipt from PayPal.`
          : "Online checkout for this skin isn’t open yet."}
        {url && sandbox && <strong> Test link: PayPal sandbox, no real money.</strong>}
      </p>
    </div>
  );
}
