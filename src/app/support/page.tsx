import type { Metadata } from "next";
import Link from "next/link";
import { devices } from "@/config/catalog";
import { faq, store } from "@/config/store";
import { DeviceArt } from "@/components/device-art";
import { FactText } from "@/components/fact";
import { visible } from "@/lib/fact";

export const metadata: Metadata = {
  title: "Support and compatibility",
  description: "Check which Sony Xperia you have, shipping, returns and how to contact Redstoneinvente.",
};

export default function Support() {
  const email = store.contactEmail();
  const qs = faq.filter((f) => visible(f.a));
  return (
    <div className="wrap" style={{ paddingBottom: 96 }}>
      <header className="page-head stack" style={{ maxWidth: 760 }}>
        <h1 style={{ fontSize: "clamp(34px,4.6vw,56px)" }}>Support</h1>
        <p className="lede">Compatibility, shipping, returns and contact.</p>
      </header>

      <section id="fit" className="band-tight stack-l" aria-labelledby="fit-h">
        <div className="stack" style={{ maxWidth: 760 }}>
          <h2 id="fit-h">Which Xperia do I have?</h2>
          <p>
            Open <strong>Settings → About phone</strong>. The model name is listed there. Skins are cut for one model
            each, and Xperia generations look alike from the back, so please check before you order.
          </p>
        </div>
        <div className="models" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 150px), 1fr))" }}>
          {devices.map((d) => (
            <Link key={d.id} href={`/shop/${d.id}`} className="model">
              <div className="model-art" style={{ height: 170 }}><DeviceArt device={d.art} /></div>
              <div className="model-body"><strong style={{ fontSize: 16 }}>{d.short}</strong></div>
            </Link>
          ))}
        </div>
        <p className="small muted">Rear outlines drawn by Redstoneinvente. Camera module shape and size differ between generations.</p>
      </section>

      {qs.length > 0 && (
        <section className="band-tight faq" aria-labelledby="faq-h">
          <h2 id="faq-h" style={{ marginBottom: 16 }}>Questions</h2>
          {qs.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <div><FactText fact={f.a} /></div>
            </details>
          ))}
        </section>
      )}

      <section className="band-tight cols" aria-labelledby="pol-h">
        <h2 id="pol-h">Shipping and returns</h2>
        <div className="stack">
          <p>Orders ship from {store.origin.label}. Shipping costs for your address are shown in the cart before you pay.</p>
          <p><Link className="link-arrow" href="/policies/shipping">Shipping policy</Link></p>
          <p><Link className="link-arrow" href="/policies/returns">Returns policy</Link></p>
        </div>
      </section>

      <section id="contact" className="band-tight cols" aria-labelledby="contact-h">
        <h2 id="contact-h">Contact</h2>
        <div className="stack">
          {email ? (
            <p>Email <a href={`mailto:${email}`}><strong>{email}</strong></a>. Include your order number if you have one.</p>
          ) : (
            <p className="muted">Contact details are being set up.</p>
          )}
        </div>
      </section>
    </div>
  );
}
