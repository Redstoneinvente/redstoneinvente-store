import type { Metadata } from "next";
import Link from "next/link";
import { contacts } from "@/config/store";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

/** Where PayPal sends buyers after paying through a payment link. */
export default function Thanks() {
  return (
    <div className="wrap" style={{ paddingBottom: 112 }}>
      <header className="page-head stack" style={{ maxWidth: 720 }}>
        <span className="eyebrow">Order placed</span>
        <h1 style={{ fontSize: "clamp(36px,5vw,60px)" }}>Thank you.</h1>
        <p className="lede">
          Your payment went through PayPal, and PayPal has emailed you a receipt. Your skin ships tracked from
          Mauritius, and you’ll get the tracking details once it’s on its way.
        </p>
      </header>
      <div className="stack" style={{ maxWidth: 720 }}>
        <p>
          Wrong model, or a question about your order? Email{" "}
          <a href={`mailto:${contacts.support}`}><strong>{contacts.support}</strong></a> with the transaction ID from your
          PayPal receipt.
        </p>
        <div className="hero-actions">
          <Link className="btn" href="/install">How to install it</Link>
          <Link className="btn btn-ghost" href="/shop">Back to the shop</Link>
        </div>
      </div>
    </div>
  );
}
