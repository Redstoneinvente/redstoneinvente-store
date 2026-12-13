import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { devices, PHONE_COLORS } from "@/config/catalog";
import renderData from "@/config/render-data.json";
import { shippingZones } from "@/config/shipping";
import { installGuide, store } from "@/config/store";
import { AddToCart } from "@/components/add-to-cart";
import { BuyWithPaypal } from "@/components/buy-with-paypal";
import { paypalLinks } from "@/config/paypal-links";
import { ColorwayPicker } from "@/components/colorway-picker";
import { DeviceArt } from "@/components/device-art";
import { FactList, FactText } from "@/components/fact";
import { InterestForm } from "@/components/interest-form";
import { LightsSwitch } from "@/components/lights-switch";
import { PhoneColorPicker } from "@/components/phone-color-picker";
import { PhoneRender } from "@/components/phone-render";
import { ProductCard } from "@/components/product-card";
import { factsFor, getDesign, getDevice, variantsFor } from "@/lib/catalog";
import { isProduction } from "@/lib/env";
import { visible } from "@/lib/fact";
import { formatMoney } from "@/lib/money";
import { productGroups, shippingEstimates, variantView, type VariantView } from "@/lib/storefront";
import { stockLevels } from "@/lib/inventory";
import { LINKS_MODE, withBase } from "@/lib/base";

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
  const title = selected.colorway === "glow" ? `${design.name} Glow skin for ${device.name} — Glow in the dark` : `${design.name} skin for ${device.name} — ${selected.colorwayName}`;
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
  const shipping = LINKS_MODE ? shippingEstimates() : [];
  const notFor = device.notCompatibleWith.map((id) => devices.find((d) => d.id === id)!.short);
  const install = visible(installGuide);
  const coverage = visible(facts.coverage);
  const zones = shippingZones.filter((z) => z.enabled || !isProduction());
  const path = `/shop/${device.id}/${design.id}`;
  const isGlow = (v: VariantView) => v.colorway === "glow";
  const glowView = views.find(isGlow);
  const hasCamera = !!(renderData as Record<string, { camera: unknown }>)[device.id]?.camera;
  const more = productGroups().filter((g) => g.device.id !== device.id && g.design.id === design.id && g.status === "in-stock").slice(0, 4);

  const bits = (v: VariantView) => {
    const priceText = v.price != null ? formatMoney(v.price) : "Price to be announced";
    const availability = !v.sellable
      ? { text: design.stage === "concept" ? "In development" : "Coming soon", cls: "tag-wait" }
      : v.available === 0
        ? { text: "Out of stock", cls: "tag-red" }
        : v.available <= 5
          ? { text: `In stock — ${v.available} left`, cls: "tag-ok" }
          : { text: "In stock", cls: "tag-ok" };
    const glow = isGlow(v);
    const name = `${device.short}, ${design.name} ${v.colorwayName}`;
    const slides: { key: string; node: React.ReactNode; caption: string; kind: string; crop?: boolean }[] = [];
    if (v.render) {
      slides.push({ key: "r", node: <div className="render-hold lit"><PhoneRender device={device.id} skin={v.render.skin} night={v.render.night} interactive priority={v.sku === selected.sku} label={`${name}, render`} /></div>, caption: glow ? "Full rear · flip the lights" : `Full rear · ${v.colorwayName}`, kind: "Render" });
      if (hasCamera)
        slides.push({ key: "c", node: <PhoneRender device={device.id} skin={v.render.skin} night={v.render.night} crop="camera" label={`${name}, camera module area, render`} />, caption: "Camera cutout", kind: "Render", crop: true });
      if (!glow)
        // eslint-disable-next-line @next/next/no-img-element
        slides.push({ key: "a", node: <img src={withBase(v.render.skin)} alt={`${name} artwork, flat`} className="art" loading="lazy" />, caption: "The artwork, flat", kind: "Artwork" });
    } else {
      slides.push({ key: "rear", node: <DeviceArt device={device.art} mode="render" tone={v.tone} className="phone" title={`${device.name} with ${v.colorwayName} skin, illustration`} />, caption: `Full rear · ${v.colorwayName}`, kind: "Illustration" });
      slides.push({ key: "cam", node: <DeviceArt device={device.art} mode="render" tone={v.tone} crop="camera" title={`${device.name} camera module area, illustration`} />, caption: "Camera module area", kind: "Illustration" });
    }
    return { priceText, availability, slides, glow, label: `${design.name} — ${v.colorwayName}, for ${device.short}` };
  };
  const all = views.map((v) => ({ v, ...bits(v) }));
  const hide = (v: VariantView) => v.sku !== selected.sku;

  return (
    <div className="pdp-root">
      <div className="wrap">
        <nav aria-label="Breadcrumb" className="crumbs">
          <Link href="/shop">Shop</Link><span aria-hidden="true">/</span>
          <Link href={`/shop/${device.id}`}>{device.short}</Link><span aria-hidden="true">/</span>
          <span>{design.name}</span>
        </nav>
        <div className="pdp">
          <section className="pdp-head stack" aria-labelledby="pdp-title">
            <div className="stack-s">
              <span className="eyebrow">Vinyl skin · {device.short}</span>
              <h1 id="pdp-title">
                {design.name} skin for {device.short}
              </h1>
              <p className="muted">{design.summary}</p>
            </div>
            {all.map(({ v, priceText, availability, glow }) => (
              <div key={v.sku} data-v={v.sku} hidden={hide(v)} style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                {glow && <span className="tag tag-glow">Special edition</span>}
                <span className="price">{v.price != null && (v.sellable || !v.testPrice) ? priceText : availability.text}</span>
                {v.testPrice && v.sellable && <span className="small muted">test price</span>}
                {(v.sellable || v.price != null) && <span className={`tag ${availability.cls}`}>{availability.text}</span>}
              </div>
            ))}
            <div className="fitbox">
              <strong>Fits {device.name}</strong>
              <span className="small">Not for {notFor.join(" or ")} or other models. <Link href="/support#fit">Check your model</Link></span>
            </div>
          </section>

          <section aria-label="Images" className="gallery" data-tilt-zone>
            {all.map(({ v, slides, glow }) => (
              <div key={v.sku} data-v={v.sku} hidden={hide(v)} className="gallery-set" data-lights={glow ? "on" : undefined} data-glow-set={glow ? "" : undefined}>
                <div className="gallery-scroll" tabIndex={0} role="group" aria-label={`${v.colorwayName}: ${slides.length} images, scroll sideways for more`}>
                  {slides.map((g) => (
                    <figure key={g.key} className={`gallery-main${glow ? " stage-glow" : ""}${g.crop ? " crop-slide" : ""}`} style={{ margin: 0 }}>
                      {g.node}
                      <figcaption className="gallery-cap">
                        <span>{g.caption}</span>
                        <span>{g.kind}</span>
                      </figcaption>
                    </figure>
                  ))}
                </div>
                <p className="small muted">
                  {v.render
                    ? glow
                      ? "Renders of Prototype Glow on the phone. Real glow depends on light exposure."
                      : "Renders made from the actual artwork. Photos of the finished vinyl will follow."
                    : `Illustration of the ${device.short} outline in this colourway. Artwork coming.`}
                </p>
              </div>
            ))}
          </section>

          <section className="pdp-buy stack-l" aria-label="Choose and buy">
            {views.length > 1 && (
              <ColorwayPicker
                path={path}
                initial={selected.sku}
                options={views.map((v) => ({ sku: v.sku, colorway: v.colorway, name: v.colorwayName, tone: v.tone, price: v.price != null ? formatMoney(v.price) : undefined, note: v.sellable && v.available === 0 ? "sold out" : !v.sellable ? "soon" : undefined }))}
              />
            )}
            {glowView?.render && (
              <fieldset className="choices colorways" data-v={glowView.sku} hidden={hide(glowView)}>
                <legend>Glow preview</legend>
                <LightsSwitch hint="The render now shows the glow" target=".pdp [data-glow-set]" />
              </fieldset>
            )}

            {views.some((v) => v.render) && <PhoneColorPicker device={device.id} colors={PHONE_COLORS[device.id]} />}

            <fieldset className="choices">
              <legend>Phone model</legend>
              <span className="choice" aria-current="true"><span>{device.name}</span></span>
              <Link href="/shop" className="choice">Different model</Link>
            </fieldset>

            {all.map(({ v, priceText, label }) => (
              <div key={v.sku} data-v={v.sku} hidden={hide(v)}>
                {v.sellable && v.available > 0 && LINKS_MODE && v.price != null ? (
                  <BuyWithPaypal
                    grams={variantsFor(device.id, design.id).find(item => item.sku === v.sku)?.packedWeightGrams ?? null}
                    sku={v.sku}
                    url={paypalLinks[v.sku]?.live || !isProduction() ? paypalLinks[v.sku]?.url ?? null : null}
                    sandbox={paypalLinks[v.sku]?.live === false}
                    price={v.price}
                    deviceName={device.name}
                    label={label}
                    shipping={shipping}
                  />
                ) : v.sellable && v.available > 0 ? (
                  <AddToCart sku={v.sku} available={v.available} label={label} priceText={priceText} max={store.maxQtyPerLine} />
                ) : (
                  <div className="panel stack">
                    <h2 style={{ fontSize: 22, letterSpacing: "-0.02em" }}>
                      {v.sellable ? "Sold out for now" : `Get one email when it’s available`}
                    </h2>
                    <p className="small muted">One email when this {design.name} skin for the {device.short} can be ordered. Nothing else.</p>
                    <InterestForm device={device.id} design={design.id} deviceName={device.short} />
                  </div>
                )}
              </div>
            ))}

            <ul className="assure">
              <li>Cut for the {device.name} only</li>
              <li>Ships tracked from {store.origin.label}. Costs shown before you pay</li>
              {device.printable && <li><span>Prefer paper? <Link href={`/printables#${device.id}`}>Free printable version</Link></span></li>}
            </ul>

            <dl className="spec">
              <div><dt>In the box</dt><dd><FactList fact={facts.contents} fallback="Being confirmed." /></dd></div>
              <div><dt>Not included</dt><dd>The phone and any case.</dd></div>
              <div><dt>SKU</dt><dd className="mono">{all.map(({ v }) => <span key={v.sku} data-v={v.sku} hidden={hide(v)}>{v.sku}</span>)}</dd></div>
            </dl>
          </section>
        </div>
      </div>

      <section className="band-tight" aria-labelledby="details" style={{ borderTop: "1px solid var(--rule)" }}>
        <div className="wrap">
          <h2 id="details" style={{ fontSize: "clamp(28px,3vw,40px)", marginBottom: 24 }}>The details.</h2>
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
              <p className="small muted" style={{ marginTop: 8 }}>
                {LINKS_MODE ? "Choose your destination in the cart for a shipping estimate." : "Exact charges for your address are shown in the cart before payment."}
              </p>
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
        </div>
      </section>

      {more.length > 0 && (
        <section className="band-tight" aria-labelledby="more" style={{ paddingBottom: 112 }}>
          <div className="wrap">
            <div className="section-head">
              <h2 id="more" style={{ fontSize: "clamp(28px,3vw,40px)" }}>You might also like.</h2>
              <Link className="link-arrow" href="/shop">All skins</Link>
            </div>
            <div className="cards">
              {more.map((g) => <ProductCard key={g.key} g={g} />)}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
