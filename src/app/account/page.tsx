import { SavedSkins } from "@/components/parcel-preview";
import { allVariantViews, shippingEstimates } from "@/lib/storefront";
import { variants, devices } from "@/config/catalog";
import type { Metadata } from "next";
import Link from "next/link";
import { paypalLinks } from "@/config/paypal-links";
import { store } from "@/config/store";
import { LINKS_MODE } from "@/lib/base";

export const metadata: Metadata = {
  title: "Your account and orders",
  description: "Find your Redstoneinvente orders, track a delivery, and get help with a change or return.",
};

export default function Account() {
  const email = store.contactEmail();
  const live = Object.values(paypalLinks).some((l) => l?.live);
  const activity = live ? "https://www.paypal.com/myaccount/activities/" : "https://www.sandbox.paypal.com/myaccount/activities/";
  const mail = (subject: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}`;

  return (
    <div className="wrap" style={{ paddingBottom: 112 }}>
      <header className="page-head stack" style={{ maxWidth: 760 }}>
        <span className="eyebrow">Account</span>
        <h1 style={{ fontSize: "clamp(36px,5vw,60px)" }}>Your account.</h1>
        <p className="lede">
          {LINKS_MODE
            ? "Save designs on this device and sign in to PayPal to see your purchases."
            : "No sign-up needed. Each order has its own page; the link is in your confirmation email."}
        </p>
      </header>

      {LINKS_MODE && <SavedSkins shipping={shippingEstimates()} products={allVariantViews().flatMap(v =>
        v.sellable && v.price != null ? [{
          sku: v.sku, href: v.href, price: v.price,
          grams: variants.find(p => p.sku === v.sku)?.packedWeightGrams ?? null,
          name: [devices.find(d => d.id === v.device)?.short, v.design, v.colorwayName].join(" · ")
        }] : []
      )} />}
      <div className="account-grid">
        {LINKS_MODE ? (
          <section className="panel stack" aria-labelledby="a-find">
            <h2 id="a-find">Find an order</h2>
            <p>
              Open your PayPal activity. Each purchase is listed as <strong>Redstoneinvente</strong>, with the skin, your
              delivery address and the transaction ID.
            </p>
            <p>
              <a className="btn" href={activity} target="_blank" rel="noopener noreferrer">
                {live ? "Sign in to PayPal" : "Open sandbox orders"}
              </a>
            </p>
            <p className="small muted">
              Paid by card without a PayPal account? Your PayPal receipt email has all the details, including the
              transaction ID.{!live && " (This preview uses PayPal’s sandbox, so the button opens the sandbox.)"}
            </p>
          </section>
        ) : (
          <section className="panel stack" aria-labelledby="a-find">
            <h2 id="a-find">Find an order</h2>
            <p>Open the order link in your confirmation email to see its status, items and delivery address.</p>
            <p className="small muted">Can’t find the email? Check spam, or ask us with the email address you ordered with.</p>
          </section>
        )}

        <section className="panel stack" aria-labelledby="a-track">
          <h2 id="a-track">Track a delivery</h2>
          <p>
            Every order ships tracked from {store.origin.label}.
            {LINKS_MODE
              ? " Once it’s posted, we add the tracking number to your PayPal transaction, so it shows in your activity."
              : " Once it’s posted, the tracking number appears on your order page and in a shipping email."}
          </p>
        </section>

        <section className="panel stack" aria-labelledby="a-help">
          <h2 id="a-help">Change, cancel or return</h2>
          <p>
            Ordered the wrong model, or need to change the address? Email us straight away with your
            {LINKS_MODE ? " PayPal transaction ID" : " order number"}.
          </p>
          <p>
            Unused skins in unopened packaging can be returned within 14 days of delivery.{" "}
            <Link href="/policies/returns">Returns policy</Link>
          </p>
          {email && (
            <p>
              <a className="btn btn-ghost" href={mail("Help with my order")}>Email support</a>
              <br />
              <span className="small muted">{email}</span>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
