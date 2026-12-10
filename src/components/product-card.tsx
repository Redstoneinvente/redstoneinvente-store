import Link from "next/link";
import { formatMoney } from "@/lib/money";
import type { ProductGroup } from "@/lib/storefront";
import { PhoneRender } from "./phone-render";

const STATUS = {
  "in-stock": { label: "In stock", cls: "tag-ok" },
  "sold-out": { label: "Sold out", cls: "tag-red" },
  "coming-soon": { label: "Coming soon", cls: "tag-wait" },
  "in-development": { label: "In development", cls: "tag-wait" },
} as const;

export function ProductCard({ g, priority }: { g: ProductGroup; priority?: boolean }) {
  const glow = g.design.id === "prototype-glow";
  const shown = g.variants.filter((v) => v.render).slice(0, 2);
  const st = STATUS[g.status];
  return (
    <Link href={g.href} className="card" data-device={g.device.id} aria-label={`${g.design.name} skin for ${g.device.name}, ${st.label}${g.fromPrice != null ? `, ${formatMoney(g.fromPrice)}` : ""}`}>
      <div className={`card-stage${glow ? " card-glow" : ""}`}>
        <div className="card-badges">
          {g.design.edition ? <span className="tag tag-edition">{g.design.edition}</span> : <span />}
          <span className={`tag ${st.cls}`}>{st.label}</span>
        </div>
        <div className="card-phones lit">
          {shown.length ? (
            shown.map((v, i) => (
              <div key={v.sku} className="card-phone">
                <PhoneRender device={g.device.id} skin={v.render!.skin} priority={priority && i === 0} />
              </div>
            ))
          ) : (
            <div className="card-phone">
              <PhoneRender device={g.device.id} tone={g.variants[0].tone} />
            </div>
          )}
        </div>
      </div>
      <div className="card-body">
        <span className="card-model">{g.device.short}</span>
        <span className="card-title">{g.design.name}</span>
        <div className="card-foot">
          <span className="card-price">
            {g.fromPrice != null ? (
              <>
                {g.variants.length > 1 && g.variants.some((v) => v.price !== g.fromPrice) ? "From " : ""}
                {formatMoney(g.fromPrice)}
                {g.testPrice && <span className="muted small"> test</span>}
              </>
            ) : (
              <span className="muted">Price soon</span>
            )}
          </span>
          <span className="swatches" aria-hidden="true">
            {g.variants.map((v) => (
              <span key={v.sku} style={{ background: v.colorway === "glow" ? "linear-gradient(135deg,#e2e9d3 50%,#8dffb5 50%)" : v.tone }} />
            ))}
          </span>
        </div>
      </div>
    </Link>
  );
}
