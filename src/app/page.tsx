import Link from "next/link";
import { devices, IN_STOCK_MODELS, PHONE_COLORS, variants, type DeviceId } from "@/config/catalog";
import { store, story } from "@/config/store";
import { DeviceArt } from "@/components/device-art";
import { LightsSwitch } from "@/components/lights-switch";
import { PhoneRender } from "@/components/phone-render";
import { ProductCard } from "@/components/product-card";
import { withBase } from "@/lib/base";
import { formatMoney } from "@/lib/money";
import { allDeviceViews, productGroups } from "@/lib/storefront";

const skinOf = (device: DeviceId, design: string, colorway: string) =>
  variants.find((v) => v.device === device && v.design === design && v.colorway === colorway)?.render ?? null;

export default function Home() {
  const views = allDeviceViews();
  const groups = productGroups();
  const live = groups.filter((g) => g.status === "in-stock");
  const glowPrice = variants.find((v) => v.colorway === "glow")?.price?.value ?? null;
  const stockedNames = IN_STOCK_MODELS.map((id) => devices.find((d) => d.id === id)!.short);
  const listNames = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0]);

  // [model, design, skin colourway, the phone's own colour]
  const hero: [DeviceId, string, string, string][] = [
    ["xperia-1-iv", "prototype", "red", "purple"],
    ["xperia-1-vi", "prototype", "dark", "khaki-green"],
    ["xperia-1-viii", "prototype", "light", "native-gold"],
  ];
  const phoneHex = (d: DeviceId, id: string) => PHONE_COLORS[d].find((c) => c.id === id)?.hex;

  return (
    <>
      <section className="hero" aria-labelledby="hero-title" data-tilt-zone>
        <div className="wrap hero-grid">
          <div className="hero-title">
            <span className="eyebrow">Redstoneinvente / Prototype</span>
            <h1 id="hero-title">Inside your Xperia.</h1>
            <p className="lede">
              Precision-cut vinyl skins inspired by the hardware under the glass. Choose your Xperia to see the fit and finishes.
            </p>
          </div>

          <div className="hero-stage">
            <div className="hero-phones lit">
              {hero.map(([d, design, c, pc], i) => {
                const r = skinOf(d, design, c);
                return (
                  <div key={d} className="hero-phone">
                    <PhoneRender device={d} skin={r?.skin} color={phoneHex(d, pc)} interactive priority={i === 1} label={`${devices.find((x) => x.id === d)!.short} in ${PHONE_COLORS[d].find((x) => x.id === pc)?.name}, Prototype ${c} skin, render`} />
                  </div>
                );
              })}
            </div>
            <div className="hero-caption">
              <label className="compare-shell">
                <input type="checkbox" aria-label="Show bare Xperia phones" />
                <span>With skin</span><span>Bare phone</span>
              </label>
              <span>Mockups · Xperia 1 IV / VI / VIII</span>
            </div>
          </div>

          <div className="hero-buy">
            <div className="hero-actions">
              <Link className="btn" href="/shop">Shop skins</Link>
              <a className="btn btn-ghost" href="#models">Find your model</a>
            </div>
            <p className="hero-fit">
              <span className="tag tag-ok">In stock</span>
              <span>{stockedNames.join(" · ")}</span>
            </p>
          </div>
        </div>
      </section>

      <div className="proof">
        <ul className="wrap">
          <li>Cut for one exact model</li>
          <li>Artwork drawn around the camera module</li>
          <li>Free printable versions</li>
          <li>Ships from {store.origin.label}</li>
        </ul>
      </div>

      <section id="models" className="band" aria-labelledby="models-title">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <div className="stack">
              <span className="eyebrow">Step one</span>
              <h2 id="models-title">Pick your Xperia.</h2>
            </div>
            <p className="muted" style={{ maxWidth: "34ch" }}>Not sure? Settings → About phone → Model. Each skin fits one generation only.</p>
          </div>
          <div className="picker" data-reveal>
            {views.filter((v) => IN_STOCK_MODELS.includes(v.device.id)).map((v) => {
              const stocked = groups.some((g) => g.device.id === v.device.id && g.status === "in-stock");
              return (
                <Link key={v.device.id} href={`/shop/${v.device.id}`} className="pick">
                  <span className={`tag ${stocked ? "tag-ok" : "tag-wait"}`}>{stocked ? "In stock" : "Soon"}</span>
                  <DeviceArt device={v.device.art} />
                  <strong>{v.device.short}</strong>
                </Link>
              );
            })}
            <Link href="/shop#unsupported" className="pick pick-other">
              <span className="tag tag-wait">Request</span>
              <span className="pick-other-mark" aria-hidden="true">+</span>
              <strong>Other Xperia</strong>
            </Link>
          </div>
        </div>
      </section>

      <section className="glow-band band" aria-labelledby="glow-title" data-lights="on" data-tilt-zone>
        <div className="wrap glow-grid">
          <div className="glow-copy stack-l" data-reveal>
            <span className="eyebrow glow">Prototype · Special edition</span>
            <h2 id="glow-title">
              Lights off. <em>It glows.</em>
            </h2>
            <p className="lede">
              Prototype Glow is our Prototype skin with its white LED strips made to glow in the dark. Prototype by
              day. Flip the switch.
            </p>
            <LightsSwitch />
            <div className="hero-actions">
              {glowPrice != null && <span className="price-xl">{formatMoney(glowPrice)}</span>}
              <Link className="btn" href="/shop/xperia-1-vi/prototype?colorway=glow">Shop Prototype Glow</Link>
            </div>
            <p className="small muted">
              Available for the {listNames(stockedNames)}. Shown in renders.
            </p>
          </div>
          <div className="glow-stage">
            <div className="hero-phones lit">
              {(["xperia-1-iv", "xperia-1-vi", "xperia-1-viii"] as DeviceId[]).map((d) => {
                const r = skinOf(d, "prototype", "glow");
                return (
                  <div key={d} className="hero-phone">
                    <PhoneRender device={d} skin={r?.skin} night={r?.night} interactive label={`${devices.find((x) => x.id === d)!.short}, Prototype Glow skin, render`} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="prototype-title" data-tilt-zone>
        <div className="wrap split">
          <div className="showcase lit" data-reveal>
            <div className="hero-phones">
              {(["light", "dark"] as const).map((c, i) => (
                <div key={c} className="hero-phone" style={i === 0 ? { left: "50%", translate: "-92% 0", rotate: "-6deg", height: "86%" } : { left: "50%", translate: "-8% 0", rotate: "5deg", height: "86%" }}>
                  <PhoneRender device="xperia-1-vi" skin={skinOf("xperia-1-vi", "prototype", c)?.skin} color={phoneHex("xperia-1-vi", c === "light" ? "platinum-silver" : "scarlet")} interactive label={`Xperia 1 VI, Prototype ${c}, render`} />
                </div>
              ))}
            </div>
          </div>
          <div className="stack-l" data-reveal>
            <span className="eyebrow">The first design</span>
            <h2 id="prototype-title">Prototype.</h2>
            <p className="lede">
              Exposed-internals artwork with white LED strips, redrawn for each model so every panel and screw head
              lines up with that phone’s own camera module. Original artwork, not a diagram of the real hardware.
            </p>
            <dl className="spec">
              <div><dt>Xperia 1 VI</dt><dd>Light · Dark</dd></div>
              <div><dt>Xperia 1 IV</dt><dd>Light · Red</dd></div>
              <div><dt>Xperia 1 VIII</dt><dd>Light · Dark</dd></div>
            </dl>
            <Link className="link-arrow" href="/shop/xperia-1-vi/prototype">Shop Prototype</Link>
          </div>
        </div>
      </section>

      <section className="band" style={{ paddingTop: 0 }} aria-labelledby="line-title">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <div className="stack">
              <span className="eyebrow">In stock now</span>
              <h2 id="line-title">The line-up.</h2>
            </div>
            <Link className="link-arrow" href="/shop">All skins</Link>
          </div>
          <div className="cards" data-reveal>
            {live.map((g) => <ProductCard key={g.key} g={g} />)}
          </div>
        </div>
      </section>

      <section className="night band" aria-labelledby="story-title">
        <div className="wrap story">
          <div className="stack-l" data-reveal>
            <span className="eyebrow">From the community</span>
            <h2 id="story-title">It started as paper.</h2>
            <p className="lede">{story.short}</p>
            <div className="hero-actions">
              <Link href="/printables" className="btn btn-ghost">Free printable skins</Link>
              <Link href="/about" className="link-arrow">The story</Link>
            </div>
          </div>
          <div className="story-art" data-reveal>
            {(["xperia-1-iv", "xperia-1-v", "xperia-1-vi", "xperia-1-viii"] as const).map((id) => {
              const p = devices.find((d) => d.id === id)!.printable?.designs[0];
              return (
                <figure key={id}>
                  <div className="paper">
                    {p ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={withBase(p.preview)} alt={`Printable ${p.name} design for the ${devices.find((d) => d.id === id)!.short}`} loading="lazy" width={160} height={350} />
                    ) : (
                      <DeviceArt device={id} />
                    )}
                  </div>
                  <figcaption>{devices.find((d) => d.id === id)!.short}</figcaption>
                </figure>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
