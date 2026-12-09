"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./cart";

export function AddToCart({
  sku,
  available,
  label,
  priceText,
  max = 10,
}: {
  sku: string;
  available: number;
  label: string;
  priceText: string;
  max?: number;
}) {
  const { add, lines } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const [showBar, setShowBar] = useState(false);
  const inCart = lines.find((l) => l.sku === sku)?.qty ?? 0;
  const limit = Math.max(0, Math.min(max, available) - inCart);

  useEffect(() => setAdded(false), [sku]);
  useEffect(() => {
    const el = btn.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const doAdd = () => {
    if (limit < 1) return;
    add(sku, Math.min(qty, limit));
    setAdded(true);
    setQty(1);
  };

  return (
    <div className="buybar">
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div className="qty" role="group" aria-label="Quantity">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity">−</button>
          <output aria-live="polite" aria-label={`Quantity ${qty}`}>{qty}</output>
          <button type="button" onClick={() => setQty((q) => Math.min(Math.max(1, limit), q + 1))} disabled={qty >= limit} aria-label="Increase quantity">+</button>
        </div>
        <button ref={btn} type="button" className="btn" style={{ flex: 1, minWidth: 180 }} onClick={doAdd} disabled={limit < 1}>
          {limit < 1 && inCart > 0 ? "All available stock is in your cart" : "Add to cart"}
        </button>
      </div>
      <p role="status" aria-live="polite" className="small" style={{ minHeight: 22 }}>
        {added && (
          <>
            Added {label} to your cart. <Link href="/cart">View cart and checkout</Link>
          </>
        )}
      </p>
      <div className="sticky-buy" data-show={showBar} aria-hidden={!showBar}>
        <div className="small" style={{ lineHeight: 1.3 }}>
          <strong>{priceText}</strong>
          <br />
          <span className="muted">{label}</span>
        </div>
        {added ? (
          <Link className="btn" href="/cart" tabIndex={showBar ? 0 : -1}>View cart</Link>
        ) : (
          <button type="button" className="btn" onClick={doAdd} disabled={limit < 1} tabIndex={showBar ? 0 : -1}>Add to cart</button>
        )}
      </div>
    </div>
  );
}
