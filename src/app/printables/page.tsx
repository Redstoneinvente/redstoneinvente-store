import type { Metadata } from "next";
import Link from "next/link";
import { devices } from "@/config/catalog";
import { DeviceArt } from "@/components/device-art";
import { Draft } from "@/components/fact";
import { isTestEnv } from "@/lib/env";
import { visible } from "@/lib/fact";
import { withBase } from "@/lib/base";
import { deviceView, formatFileSize, publicFileSize } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Free printable Xperia skins",
  description: "Free printable paper skins for Sony Xperia phones. Download the PDF for your model. No sign-up.",
};

export default function Printables() {
  const list = devices.filter((d) => d.printable).map((d) => {
    const size = publicFileSize(d.printable!.file);
    return { d, has: size !== null, size, v: deviceView(d) };
  });
  const shown = list.filter((x) => x.has || isTestEnv());
  return (
    <div className="wrap" style={{ paddingBottom: 96 }}>
      <header className="page-head stack" style={{ maxWidth: 760 }}>
        <h1 style={{ fontSize: "clamp(34px,4.6vw,56px)" }}>Free printable skins</h1>
        <p className="lede">
          The paper skins that started Redstoneinvente. Free to download and print, no sign-up. Pick your exact model.
        </p>
      </header>
      {shown.length === 0 ? (
        <p className="alert alert-info">Printable PDFs are being uploaded. Check back soon.</p>
      ) : (
        <ul className="printables" style={{ listStyle: "none", margin: "24px 0 0", padding: 0 }}>
          {shown.map(({ d, has, size, v }) => {
            const ins = visible(d.printable!.instructions);
            return (
              <li key={d.id} id={d.id} className="printable">
                <div className="printable-head">
                  <div>
                    <h2 style={{ fontSize: 22 }}>{d.name}</h2>
                    <p className="small muted">
                      {d.printable!.designs.length} {d.printable!.designs.length === 1 ? "design" : "designs"} · A4 PDF
                      {size !== null && <> · {formatFileSize(size)}</>}
                    </p>
                  </div>
                  {has ? (
                    <a className="btn btn-small" href={withBase(d.printable!.file)} download aria-label={`Download PDF for the ${d.name}`}>
                      Download PDF
                    </a>
                  ) : (
                    <p className="small err">PDF not uploaded yet: add {d.printable!.file} under /public <Draft /></p>
                  )}
                </div>
                {d.printable!.designs.length > 0 ? (
                  <ul className="printable-designs" tabIndex={0} aria-label={`Designs in the ${d.short} PDF`}>
                    {d.printable!.designs.map((x) => (
                      <li key={x.name}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={withBase(x.preview)} alt={`${x.name} printable design for the ${d.short}, flat artwork`} loading="lazy" width={160} height={350} />
                        <span className="small">{x.name}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="printable-art"><DeviceArt device={d.art} /></div>
                )}
                {ins && (
                  <details>
                    <summary className="small">How to print{ins.isDraft && <Draft />}</summary>
                    <ol className="small">{ins.value.map((s) => <li key={s}>{s}</li>)}</ol>
                  </details>
                )}
                {v.physical === "on-sale" && (
                  <Link className="link-arrow small" href={`/shop/${d.id}`}>Vinyl version available</Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="small muted" style={{ marginTop: 24, maxWidth: "60ch" }}>
        For personal use. Printed paper skins are a different thing from our vinyl skins: they’re for trying a design
        on your own phone, not a substitute for a precision-cut skin.
      </p>
    </div>
  );
}
