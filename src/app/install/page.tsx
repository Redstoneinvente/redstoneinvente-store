import type { Metadata } from "next";
import Link from "next/link";
import { installGuide, store } from "@/config/store";
import { DeviceArt } from "@/components/device-art";
import { Draft } from "@/components/fact";
import { visible } from "@/lib/fact";

export const metadata: Metadata = {
  title: "How to apply your Xperia skin",
  description: "Step-by-step installation guide for Redstoneinvente vinyl skins for Sony Xperia.",
};

export default function Install() {
  const g = visible(installGuide);
  const email = store.contactEmail();
  return (
    <div className="wrap" style={{ paddingBottom: 96 }}>
      <header className="page-head stack" style={{ maxWidth: 760 }}>
        <h1 style={{ fontSize: "clamp(34px,4.6vw,56px)" }}>Applying your skin</h1>
        <p className="lede">A few minutes, clean hands and a dust-free table.</p>
      </header>
      <div className="cols band-tight">
        <div className="stage" style={{ aspectRatio: "3/4", display: "grid", placeItems: "center", alignSelf: "start" }}>
          <DeviceArt device="xperia-1-vi" mode="line" crop="camera" className="camera-crop" title="Camera module outline: align this cutout first" />
        </div>
        {g ? (
          <div className="stack">
            {g.isDraft && <p className="small">Draft steps <Draft /> Not shown in production until confirmed.</p>}
            <ol className="steps">
              {g.value.map((s) => (
                <li key={s.title}><strong>{s.title}</strong><span className="muted">{s.body}</span></li>
              ))}
            </ol>
          </div>
        ) : (
          <div className="stack">
            <p>The full guide is being finalised and will be included with your order.</p>
            <p className="muted">Need help now? {email ? <a href={`mailto:${email}`}>{email}</a> : <Link href="/support#contact">Contact us</Link>}</p>
          </div>
        )}
      </div>
    </div>
  );
}
