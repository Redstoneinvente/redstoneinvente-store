import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeviceArt } from "@/components/device-art";
import { FactText } from "@/components/fact";
import { InterestForm } from "@/components/interest-form";
import { getDevice } from "@/lib/catalog";
import { formatMoney } from "@/lib/money";
import { designViews, deviceView } from "@/lib/storefront";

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
  const ds = designViews(d.id);

  return (
    <div className="wrap">
      <nav aria-label="Breadcrumb" className="small muted" style={{ paddingTop: 20 }}>
        <Link href="/shop">Shop</Link> / {d.short}
      </nav>
      <div className="split band-tight">
        <div className="stage device-stage">
          <DeviceArt device={d.art} className="fit-h" title={`${d.name} rear outline`} />
        </div>
        <div className="stack-l">
          <div className="stack">
            <h1 style={{ fontSize: "clamp(34px,4.6vw,56px)" }}>{d.name}</h1>
            <p className="lede">
              {ds.length
                ? `${ds.length} design${ds.length > 1 ? "s" : ""} drawn for the ${d.short}.`
                : `No vinyl skin for the ${d.short} yet.`}
            </p>
          </div>
          <dl className="spec">
            <div><dt>Vinyl skin</dt><dd>{v.physical === "on-sale" ? `On sale${v.fromPrice != null ? `, from ${formatMoney(v.fromPrice)}` : ""}` : v.physical === "sold-out" ? "Sold out for now" : v.physical === "in-development" ? "In development" : "Not available yet"}</dd></div>
            <div><dt>Free printable</dt><dd>{v.printable ? <Link href={`/printables#${d.id}`}>Download the PDF</Link> : d.printable ? "Coming to the printables page" : "Not available"}</dd></div>
            <div><dt>Check yours</dt><dd><FactText fact={d.identify} fallback="Settings → About phone → Model" /></dd></div>
          </dl>
        </div>
      </div>

      {ds.length > 0 && (
        <section className="band-tight stack-l" aria-labelledby="designs">
          <h2 id="designs">Designs</h2>
          <div className="models" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))" }}>
            {ds.map(({ design, variants: vs, sellable, inStock, fromPrice, testPrice }) => (
              <Link key={design.id} href={`/shop/${d.id}/${design.id}`} className="model">
                <div className="model-art design-row">
                  {vs.map((x) => <DeviceArt key={x.sku} device={d.art} mode="render" tone={x.tone} className="phone" />)}
                </div>
                <div className="model-body">
                  <strong>{design.name}</strong>
                  <p className="muted">{design.summary}</p>
                  <div className="model-status">
                    {sellable ? (
                      inStock ? <span className="tag tag-ok">On sale{fromPrice != null && ` · from ${formatMoney(fromPrice)}`}{testPrice && " (test)"}</span> : <span className="tag tag-wait">Sold out</span>
                    ) : (
                      <span className="tag tag-wait">In development</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {v.interest && (
        <section className="band-tight" aria-labelledby="interest" style={{ paddingBottom: 96 }}>
          <div className="panel split" style={{ alignItems: "start" }}>
            <div className="stack">
              <h2 id="interest">Want a vinyl skin for the {d.short}?</h2>
              <p className="muted">
                Leave your email and we’ll write once if one becomes available. Requests help decide which model is
                next; there’s no release date yet.
              </p>
            </div>
            <InterestForm device={d.id} deviceName={d.short} />
          </div>
        </section>
      )}
    </div>
  );
}
