import type { Metadata } from "next";
import Link from "next/link";
import { DeviceArt } from "@/components/device-art";
import { formatMoney } from "@/lib/money";
import { allDeviceViews } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Shop Xperia skins by model",
  description: "Choose your Sony Xperia model to see the vinyl skins cut for it.",
};

const STATUS = {
  "on-sale": { label: "Vinyl skins on sale", cls: "tag-ok" },
  "sold-out": { label: "Sold out · register interest", cls: "tag-wait" },
  "in-development": { label: "Vinyl in development", cls: "tag-wait" },
  none: { label: "Vinyl: register interest", cls: "" },
} as const;

export default function Shop() {
  const views = allDeviceViews().sort((a, b) => Number(!!b.device.featured) - Number(!!a.device.featured));
  return (
    <div className="wrap">
      <header className="page-head stack">
        <h1 style={{ fontSize: "clamp(34px,4.6vw,56px)" }}>Choose your Xperia</h1>
        <p className="lede">Every skin is cut for one exact model. Not sure which you have? Open Settings → About phone.</p>
      </header>
      <ul className="models" style={{ listStyle: "none", padding: 0, margin: "24px 0 96px" }}>
        {views.map((v) => {
          const s = STATUS[v.physical];
          return (
            <li key={v.device.id} style={{ display: "grid" }}>
              <Link href={`/shop/${v.device.id}`} className="model">
                <div className="model-art"><DeviceArt device={v.device.art} /></div>
                <div className="model-body">
                  <strong>{v.device.name}</strong>
                  <div className="model-status">
                    <span className={`tag ${s.cls}`}>{s.label}</span>
                    {v.printable && <span className="tag">Free printable</span>}
                  </div>
                  {v.fromPrice != null && (
                    <span className="small">From {formatMoney(v.fromPrice)}{v.testPrice && " (test price)"}</span>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
