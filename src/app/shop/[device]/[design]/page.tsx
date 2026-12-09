import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { devices } from "@/config/catalog";
import { shippingZones } from "@/config/shipping";
import { installGuide, store } from "@/config/store";
import { AddToCart } from "@/components/add-to-cart";
import { ColorwayPicker } from "@/components/colorway-picker";
import { DeviceArt } from "@/components/device-art";
import { FactList, FactText } from "@/components/fact";
import { InterestForm } from "@/components/interest-form";
import { factsFor, getDesign, getDevice, variantsFor } from "@/lib/catalog";
import { isProduction } from "@/lib/env";
import { visible } from "@/lib/fact";
import { formatMoney } from "@/lib/money";
import { variantView, type VariantView } from "@/lib/storefront";
import { withBase } from "@/lib/base";
import { stockLevels } from "@/lib/inventory";

type P = PageProps<"/shop/[device]/[design]">;

async function resolve(props: P) {
  const { device: dId, design: gId } = await props.params;
  const sp = await props.searchParams;
  const device = getDevice(dId);
  const design = getDesign(gId);
  if (!device || !design) return null;
  const stock = stockLevels();
  const views = variantsFor(device.id, design.id).map((v) => variantView(v, stock));
  if (!views.length) return null;
  const want = typeof sp.colorway === "string" ? sp.colorway : null;
  const selected =
    views.find((v) => v.colorway === want) ?? views.find((v) => v.sellable && v.available > 0) ?? views[0];
  return { device, design, views, selected };
}

export async function generateMetadata(props: P): Promise<Metadata> {
  const r = await resolve(props);
  if (!r) return {};
  const { device, design, selected } = r;
  const title = `${design.name} skin for ${device.name} — ${selected.colorwayName}`;
  const description = `${design.summary} Cut for the ${device.name} only.${selected.sellable && selected.price != null && !selected.testPrice ? ` ${formatMoney(selected.price)}.` : ""}`;
  return {
    title,
    description,
    alternates: { canonical: `/shop/${device.id}/${design.id}?colorway=${selected.colorway}` },
    openGraph: { title: `${title} · Redstoneinvente`, description, type: "website" },
  };
}

export default async function ProductPage(props: P) {
  const r = await resolve(props);
  if (!r) notFound();
  const { device, design, views, selected } = r;
  const facts = factsFor(device.id, design.id);
  const notFor = device.notCompatibleWith.map((id) => devices.find((d) => d.id === id)!.short);
  const install = visible(installGuide);
  const coverage = visible(facts.coverage);
  const zones = shippingZones.filter((z) => z.enabled || !isProduction());
  const path = `/shop/${device.id}/${design.id}`;

  const bits = (v: VariantView) => {
    const priceText = v.price != null ? formatMoney(v.price) : "Price to be announced";
    const availability = !v.sellable
      ? { text: design.stage === "concept" ? "In development — not yet for sale" : "Not on sale yet", cls: "tag-wait" }
      : v.available === 0
        ? { text: "Out of stock", cls: "tag-red" }
        : v.available <= 5
          ? { text: `In stock — ${v.available} left`, cls: "tag-ok" }
          : { text: "In stock", cls: "tag-ok" };
    const hasImages = v.images.length > 0;
    const gallery = hasImages
      ? v.images.map((img, i) => ({
          key: img.src,
          node: <Image src={withBase(img.src)} alt={img.alt} width={img.width} height={img.height} priority={i === 0 && v.sku === selected.sku} sizes="(min-width: 960px) 58vw, 86vw" className={i === 0 ? "phone art" : "art"} />,
          caption: img.caption ?? img.alt,
          kind: img.kind === "render" ? "Render" : img.kind === "flat" ? "Artwork" : "Photo",
        }))
      : [
          { key: "rear", node: <DeviceArt device={device.art} mode="render" tone={v.tone} className="phone" title={`${device.name} with ${v.colorwayName} skin, illustration`} />, caption: `Full rear · ${v.colorwayName}`, kind: "Illustration" },
          { key: "cam", node: <DeviceArt device={device.art} mode="render" tone={v.tone} crop="camera" title={`${device.name} camera module area, illustration`} />, caption: "Camera module area", kind: "Illustration" },
        ];
    if (coverage)
      gallery.push({ key: "cov", node: <DeviceArt device={device.art} mode="coverage" title={`${device.name} outline with covered area hatched`} />, caption: "Covered area (hatched)", kind: coverage.isDraft ? "Diagram · draft" : "Diagram" });
    const label = `${design.name} — ${v.colorwayName}, for ${device.short}`;
    return { priceText, availability, gallery, hasImages, label };
  };
  const all = views.map((v) => ({ v, ...bits(v) }));
  const hide = (v: VariantView) => v.sku !== selected.sku;

  return (
    <div className="wrap">
      <nav aria-label="Breadcrumb" className="small muted" style={{ paddingTop: 20 }}>
        <Link href="/shop">Shop</Link> / <Link href={`/shop/${device.id}`}>{device.short}</Link> / {design.name}
      </nav>
      <div className="pdp pdp-root">
        <section className="pdp-head stack" aria-labelledby="pdp-title">
          <div className="stack-s">
              <h1 id="pdp-title" style={{ fontSize: "clamp(32px, 3.6vw, 46px)" }}>
                {design.name} skin for {device.short}
              </h1>
              <p className="muted">{design.summary}</p>
            </div>

            <div className="fitbox">
              <strong>Fits: {device.name}</strong>
              <span className="small">Not for {notFor.join(" or ")} or other models. <Link href="/support#fit">Check your model</Link></span>
            </div>
          {all.map(({ v, priceText, availability }) => (
            <div key={v.sku} data-v={v.sku} hidden={hide(v)} style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
              <span className="price">{v.sellable ? priceText : availability.text}</span>
              {v.testPrice && v.sellable && <span className="small muted">test price</span>}
              {v.sellable && <span className={`tag ${availability.cls}`}>{availability.text}</span>}
            </div>
          ))}
        </section>
        <section aria-label="Images" className="gallery">
          {all.map(({ v, gallery, hasImages }) => (
            <div key={v.sku} data-v={v.sku} hidden={hide(v)} className="gallery-set">
              <div className="gallery-scroll" tabIndex={0} role="group" aria-label={`${v.colorwayName}: ${gallery.length} images, scroll sideways for more`}>
                {gallery.map((g) => (
                  <figure key={g.key} className={`stage gallery-main${v.colorway === "dark" ? " stage-dark" : ""}`} style={{ margin: 0 }}>
                    {g.node}
                    <figcaption className="gallery-cap">
                      <span>{g.caption}</span>
                      <span>{g.kind}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
              <p className="small muted">
                {hasImages
                  ? "Shown: the flat artwork from the design file. Photos of the finished vinyl skin will follow."
                  : `Illustrations show the ${device.short} outline and colourway tone, not the printed artwork.`}
              </p>
            </div>
          ))}
        </section>

        <section className="pdp-buy stack-l" aria-label="Choose and buy">
          <ColorwayPicker
            path={path}
            initial={selected.sku}
            options={views.map((v) => ({ sku: v.sku, colorway: v.colorway, name: v.colorwayName, tone: v.tone, note: v.sellable && v.available === 0 ? "sold out" : undefined }))}
          />

          <fieldset className="choices">
            <legend>Phone model</legend>
            <span className="choice" aria-current="true"><span>{device.name}</span></span>
            <Link href="/shop" className="choice">Different model</Link>
          </fieldset>

          {all.map(({ v, priceText, label }) => (
            <div key={v.sku} data-v={v.sku} hidden={hide(v)}>
              {v.sellable && v.available > 0 ? (
                <AddToCart sku={v.sku} available={v.available} label={label} priceText={priceText} max={store.maxQtyPerLine} />
              ) : (
                <div className="panel stack">
                  <h2 style={{ fontSize: 20 }}>{v.sellable ? "Sold out for now" : `Get one email when the ${design.name} skin is available`}</h2>
                  <InterestForm device={device.id} design={design.id} deviceName={device.short} />
                </div>
              )}
            </div>
          ))}

          <dl className="spec">
            <div><dt>In the box</dt><dd><FactList fact={facts.contents} fallback="Being confirmed." /></dd></div>
            <div><dt>Not included</dt><dd>The phone and any case.</dd></div>
            <div><dt>Ships from</dt><dd>{store.origin.label}. Costs shown at checkout before you pay. <Link href="/policies/shipping">Shipping</Link></dd></div>
            <div><dt>SKU</dt><dd className="mono">{all.map(({ v }) => <span key={v.sku} data-v={v.sku} hidden={hide(v)}>{v.sku}</span>)}</dd></div>
          </dl>
        </section>
      </div>

      <section className="band-tight" aria-labelledby="details" style={{ borderTop: "1px solid var(--rule)", paddingBottom: 96 }}>
        <h2 id="details" className="sr-only">Details</h2>
        <div className="facts">
          <div className="fact">
            <h3>The design</h3>
            <p>{design.description}</p>
          </div>
          <div className="fact">
            <h3>What it covers</h3>
            <div className="coverage">
              {coverage ? <DeviceArt device={device.art} mode="coverage" title={`${device.name} outline with covered area hatched`} /> : <DeviceArt device={device.art} mode="line" />}
              <FactList fact={facts.coverage} fallback="Exact coverage is being confirmed against the final cut." />
            </div>
          </div>
          {visible(facts.material) && (
            <div className="fact">
              <h3>Material and finish</h3>
              <FactList fact={facts.material} fallback="" />
            </div>
          )}
          <div className="fact">
            <h3>Cases</h3>
            <p><FactText fact={facts.caseCompatibility} fallback="Case compatibility hasn’t been confirmed yet. If you use a case, ask us before ordering." /></p>
          </div>
          <div className="fact">
            <h3>Shipping</h3>
            <ul>
              {zones.map((z) => (
                <li key={z.id}>
                  {z.name}:{" "}
                  {z.rates.map((r) => {
                    const e = visible(r.estimate);
                    return <span key={r.id}>{r.label}{e ? `, ${e.value}` : ""}{e?.isDraft ? " (draft)" : ""}</span>;
                  })}
                </li>
              ))}
            </ul>
            <p className="small muted" style={{ marginTop: 8 }}>Exact charges for your address are shown in the cart before payment.</p>
          </div>
          <div className="fact">
            <h3>Installing it</h3>
            {install ? (
              <p>{install.value.length} short steps, starting with the camera cutout. <Link href="/install">Read the guide</Link></p>
            ) : (
              <p className="pending">The installation guide is being finalised.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
