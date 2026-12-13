import type { Metadata } from "next";
import Link from "next/link";
import { store } from "@/config/store";
import { LINKS_MODE } from "@/lib/base";

export const metadata: Metadata = {
  title: "Your account and orders",
  description: "Find your Redstoneinvente orders, track a delivery, and get help with a change or return.",
};

export default function Account() {
  const email = store.contactEmail();
  const activity = "https://www.paypal.com/myaccount/activities/";
  const mail = (subject: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}`;

  return (
    <div className="wrap" style={{ paddingBottom: 112 }}>
      <header className="page-head stack" style={{ maxWidth: 760 }}>
        <span className="eyebrow">Account</span>
        <h1 style={{ fontSize: "clamp(36px,5vw,60px)" }}>Your account.</h1>
        <p className="lede">
          {LINKS_MODE
            ? "Your cart is saved in this browser. Sign in to PayPal to see your purchases."
            : "No sign-up needed. Each order has its own page; the link is in your confirmation email."}
        </p>
      </header>

      {LINKS_MODE && <p className="band-tight"><Link className="btn btn-ghost" href="/cart">View your cart</Link></p>}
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
                Sign in to PayPal
              </a>
            </p>
            <p className="small muted">
              Paid by card without a PayPal account? Your PayPal receipt email has all the details, including the
              transaction ID.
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
            For return enquiries, include your purchase date.{" "}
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
