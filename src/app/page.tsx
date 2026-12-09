import Link from "next/link";
import { withBase } from "@/lib/base";
import Image from "next/image";
import { devices, variants } from "@/config/catalog";
import { story } from "@/config/store";
import { DeviceArt } from "@/components/device-art";
import { formatMoney } from "@/lib/money";
import { allDeviceViews, designViews } from "@/lib/storefront";

export default function Home() {
  const featured = devices.find((d) => d.featured)!;
  const views = allDeviceViews();
  const fv = views.find((v) => v.device.id === featured.id)!;
  const designs = designViews(featured.id);
  const teardown = variants.filter((v) => v.device === featured.id && v.design === "teardown");
  const heroHasPhotos = teardown.some((v) => v.images.length > 0);
  const others = views.filter((v) => v.device.id !== featured.id);

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          <div className="hero-title">
            <h1 id="hero-title">Precision-cut vinyl skins for Sony&nbsp;Xperia.</h1>
            <p className="lede">
              Teardown, our first design, is cut for the {featured.short}, drawn around its rear silhouette and camera
              module.
            </p>
          </div>

          <div className="hero-stage-wrap">
            <div className="hero-stage">
              {(teardown.some((v) => v.images[0]) ? teardown.filter((v) => v.images[0]) : teardown).map((v, i) => (
                <figure key={v.sku}>
                  {v.images[0] ? (
                    <Image src={withBase(v.images[0].src)} alt={v.images[0].alt} width={v.images[0].width} height={v.images[0].height} priority={i === 0} className="phone" />
                  ) : (
                    <DeviceArt device={featured.id} mode="render" tone={v.tone} className="phone" title={`${featured.name}, Teardown ${v.colorwayName} colourway (illustration)`} />
                  )}
                  <figcaption>{v.colorwayName}{v.images[0] ? ` · ${v.images[0].kind === "photo" ? "photo" : v.images[0].kind === "render" ? "render" : "artwork"}` : ""}</figcaption>
                </figure>
              ))}
            </div>
          </div>

          <div className="hero-buy">
            <div className="hero-actions">
              <Link className="btn" href={`/shop/${featured.id}/teardown`}>
                Shop {featured.short} skins
              </Link>
              {fv.fromPrice != null && (
                <span className="nowrap">
                  From <strong>{formatMoney(fv.fromPrice)}</strong>
                  {fv.testPrice && <span className="muted small"> (test price)</span>}
                </span>
              )}
            </div>
            <p className="hero-fit">
              <span>
                Fits <strong>{featured.name}</strong> only.
              </span>
              <Link href="/support#fit">How to check your model</Link>
            </p>
          </div>
          {!heroHasPhotos && (
            <p className="hero-note">Colourway illustrations on the {featured.short} outline. Product photography to come.</p>
          )}
        </div>
      </section>

      <section className="band" aria-labelledby="fit-title">
        <div className="wrap split">
          <div className="stage" style={{ aspectRatio: "5 / 4", display: "grid", placeItems: "center" }}>
            <DeviceArt device={featured.id} mode="line" crop="camera" className="camera-crop" title={`${featured.name} camera module, line drawing`} />
          </div>
          <div className="stack-l">
            <h2 id="fit-title">One skin, one exact model.</h2>
            <p className="lede">
              Each skin is cut for a single Xperia generation, with the artwork laid out around that phone’s rear
              silhouette and camera module. Picking the right model is the one thing that matters.
            </p>
            <dl className="spec">
              <div><dt>Designed for</dt><dd>{featured.name}</dd></div>
              <div><dt>Not for</dt><dd>{featured.notCompatibleWith.map((id) => devices.find((d) => d.id === id)!.short).join(", ")} or any other model</dd></div>
              <div><dt>Check yours</dt><dd>Settings → About phone → Model</dd></div>
            </dl>
            <Link className="link-arrow" href="/support#fit">Compatibility questions</Link>
          </div>
        </div>
      </section>

      <section className="band" style={{ paddingTop: 0 }} aria-labelledby="designs-title">
        <div className="wrap stack-l">
          <h2 id="designs-title">Designs for the {featured.short}</h2>
          <div className="models" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))" }}>
            {designs.map(({ design, variants: vs, sellable, inStock, fromPrice, testPrice }) => (
              <Link key={design.id} href={`/shop/${featured.id}/${design.id}`} className="model">
                <div className="model-art design-row">
                  {vs.map((v) => (
                    <DeviceArt key={v.sku} device={featured.id} mode="render" tone={v.tone} className="phone" />
                  ))}
                </div>
                <div className="model-body">
                  <strong>{design.name}</strong>
                  <p className="muted">{design.summary}</p>
                  <div className="model-status">
                    {sellable ? (
                      inStock ? (
                        <span className="tag tag-ok">On sale{fromPrice != null && ` · from ${formatMoney(fromPrice)}`}{testPrice && " (test)"}</span>
                      ) : (
                        <span className="tag tag-wait">Sold out · register interest</span>
                      )
                    ) : (
                      <span className="tag tag-wait">In development · register interest</span>
                    )}
                    <span className="tag">{vs.map((v) => v.colorwayName.split(" /")[0]).join(" · ")}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="night band" aria-labelledby="story-title">
        <div className="wrap story">
          <div className="stack-l">
            <h2 id="story-title">It started as paper.</h2>
            <p className="lede">{story.short}</p>
            <div className="hero-actions">
              <Link href="/printables" className="btn btn-ghost">Free printable skins</Link>
              <Link href="/about" className="link-arrow">The story</Link>
            </div>
          </div>
          <div className="story-art">
            {(["xperia-1-iv", "xperia-1-vi", "xperia-1-viii"] as const).map((id) => (
              <figure key={id}>
                <DeviceArt device={id} mode="line" />
                <figcaption>{devices.find((d) => d.id === id)!.short}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="other-title">
        <div className="wrap stack-l">
          <div className="stack">
            <h2 id="other-title">Other Xperia models</h2>
            <p className="lede">Vinyl skins for these aren’t available yet. Tell us which one you have and we’ll email you once if that changes.</p>
          </div>
          <div className="models">
            {others.map((v) => (
              <Link key={v.device.id} href={`/shop/${v.device.id}`} className="model">
                <div className="model-art"><DeviceArt device={v.device.art} /></div>
                <div className="model-body">
                  <strong>{v.device.short}</strong>
                  <div className="model-status">
                    {v.physical === "on-sale" ? <span className="tag tag-ok">Vinyl on sale</span> : <span className="tag">Vinyl: register interest</span>}
                    {v.printable && <span className="tag">Free printable</span>}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
