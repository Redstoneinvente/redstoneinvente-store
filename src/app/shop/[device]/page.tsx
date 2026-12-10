import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IN_STOCK_MODELS } from "@/config/catalog";
import { FactText } from "@/components/fact";
import { InterestForm } from "@/components/interest-form";
import { PhoneRender } from "@/components/phone-render";
import { ProductCard } from "@/components/product-card";
import { getDevice } from "@/lib/catalog";
import { formatMoney } from "@/lib/money";
import { deviceView, productGroups } from "@/lib/storefront";

export async function generateMetadata({ params }: PageProps<"/shop/[device]">): Promise<Metadata> {
  const d = getDevice((await params).device);
  if (!d) return {};
  return {
    title: `${d.short} skins`,
    description: `Vinyl skins and free printable skins for the ${d.name}. Check compatibility and availability.`,
    alternates: { canonical: `/shop/${d.id}` },
  };
}

export default async function DevicePage({ params }: PageProps<"/shop/[device]">) {
  const d = getDevice((await params).device);
  if (!d) notFound();
  const v = deviceView(d);
  const groups = productGroups().filter((g) => g.device.id === d.id);
  const stocked = IN_STOCK_MODELS.includes(d.id);
  const lead = groups.flatMap((g) => g.variants).filter((x) => x.render);
  const hero = [lead.find((x) => x.design !== "prototype-glow"), lead.find((x) => x.design === "prototype-glow")].filter(Boolean) as typeof lead;

  return (
    <div data-tilt-zone>
      <div className="wrap">
        <nav aria-label="Breadcrumb" className="crumbs">
          <Link href="/shop">Shop</Link><span aria-hidden="true">/</span><span>{d.short}</span>
        </nav>
        <div className="split band-tight">
          <div className="showcase lit">
            <div className="hero-phones">
              {hero.length ? (
                hero.map((x, i) => (
                  <div key={x.sku} className="hero-phone" style={hero.length === 1 ? { left: "50%", translate: "-50% 0", height: "86%" } : i === 0 ? { left: "50%", translate: "-92% 0", rotate: "-6deg", height: "86%" } : { left: "50%", translate: "-8% 0", rotate: "5deg", height: "86%" }}>
                    <PhoneRender device={d.id} skin={x.render!.skin} interactive priority label={`${d.short}, ${x.colorwayName}, render`} />
                  </div>
                ))
              ) : (
                <div className="hero-phone" style={{ left: "50%", translate: "-50% 0", height: "86%" }}>
                  <PhoneRender device={d.id} interactive label={`${d.name}, render`} />
                </div>
              )}
            </div>
          </div>
          <div className="stack-l">
            <div className="stack">
              <span className={`tag ${stocked ? "tag-ok" : "tag-wait"}`} style={{ justifySelf: "start", width: "fit-content" }}>{stocked ? "In stock" : "Coming soon"}</span>
              <h1>{d.name}</h1>
              <p className="lede">
                {groups.length
                  ? `${groups.length} skin${groups.length > 1 ? "s" : ""} cut for the ${d.short}${v.fromPrice != null ? `, from ${formatMoney(v.fromPrice)}` : ""}.`
                  : `No vinyl skin for the ${d.short} yet.`}
              </p>
            </div>
            <dl className="spec">
              <div><dt>Free printable</dt><dd>{v.printable ? <Link href={`/printables#${d.id}`}>Download the PDF</Link> : "Not available"}</dd></div>
              <div><dt>Check yours</dt><dd><FactText fact={d.identify} fallback="Settings → About phone → Model" /></dd></div>
            </dl>
            {groups.length > 0 && <a className="btn" href="#skins" style={{ justifySelf: "start", width: "fit-content" }}>See the skins</a>}
          </div>
        </div>

        {groups.length > 0 && (
          <section id="skins" className="band-tight" aria-labelledby="skins-title">
            <h2 id="skins-title" style={{ fontSize: "clamp(28px,3vw,40px)", marginBottom: 24 }}>Skins for the {d.short}.</h2>
            <div className="cards">
              {groups.map((g) => <ProductCard key={g.design.id} g={g} />)}
            </div>
          </section>
        )}

        {v.interest && !stocked && (
          <section className="band-tight" aria-labelledby="interest" style={{ paddingBottom: 112 }}>
            <div className="panel split" style={{ alignItems: "start" }}>
              <div className="stack">
                <h2 id="interest" style={{ fontSize: "clamp(26px,2.6vw,36px)" }}>Want one for the {d.short}?</h2>
                <p className="muted">
                  Leave your email and we’ll write once when skins for the {d.short} can be ordered. Requests help decide
                  what’s next; there’s no release date yet.
                </p>
              </div>
              <InterestForm device={d.id} deviceName={d.short} />
            </div>
          </section>
        )}
        <div style={{ height: 64 }} />
      </div>
    </div>
  );
}
