"use client";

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
  sku,
  url,
  sandbox,
  price,
  deviceName,
  label,
  shipping,
}: {
  sku: string;
  url: string | null;
  sandbox: boolean;
  price: number;
  deviceName: string;
  label: string;
  shipping: ShippingEstimate[];
}) {
  const id = useId();
  const [country, setCountry] = useState("MU");
  const [confirmed, setConfirmed] = useState(false);
  const [nudge, setNudge] = useState(false);
  useEffect(() => {
    // Best guess from the browser's region; the buyer can change it.
    const region = navigator.language.split("-")[1]?.toUpperCase();
    if (region && shipping.some((s) => s.code === region)) setCountry(region);
  }, [shipping]);
  useEffect(() => setConfirmed(false), [sku]);

  const s = shipping.find((x) => x.code === country);
  const buy = () => {
    if (!url) return;
    if (!confirmed) return setNudge(true);
    window.location.assign(url);
  };

  return (
    <div className="buybar paypal-buy" data-sku={sku}>
      <div className="field">
        <label htmlFor={`${id}-c`}>Ship to</label>
        <select id={`${id}-c`} className="input" value={country} onChange={(e) => setCountry(e.target.value)}>
          {shipping.map((x) => <option key={x.code} value={x.code}>{x.country}</option>)}
          <option value="other">Somewhere else</option>
        </select>
      </div>

      <div className="ship-est" aria-live="polite">
        {s ? (
          <>
            {s.options.map((o) => (
              <div key={o.label} className="ship-row">
                <span>
                  {o.label}
                  {o.carrier ? <span className="muted"> · {o.carrier}</span> : null}
                  {o.estimate ? <span className="muted"> · {o.estimate}</span> : null}
                </span>
                <span className="ship-price">
                  <strong className="nowrap">{o.from != null ? `from ${fmt(o.from)}` : "At payment"}</strong>
                  {o.from != null && o.draft ? <span className="small muted">draft rate</span> : null}
                </span>
              </div>
            ))}
            <p className="small muted">
              PayPal adds the shipping for your address before you pay, so you see the full total first.
            </p>
          </>
        ) : (
          <p className="small">
            We may not ship there yet. <Link href="/support#contact">Ask us</Link> before ordering.
          </p>
        )}
      </div>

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
        <button type="button" className="btn btn-paypal" onClick={buy} disabled={!s}>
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
