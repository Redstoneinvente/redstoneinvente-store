import type { Metadata } from "next";
import Link from "next/link";
import { devices } from "@/config/catalog";
import { DeviceArt } from "@/components/device-art";
import { Draft } from "@/components/fact";
import { isTestEnv } from "@/lib/env";
import { visible } from "@/lib/fact";
import { deviceView, publicFileExists } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Free printable Xperia skins",
  description: "Free printable paper skins for Sony Xperia phones. Download the PDF for your model. No sign-up.",
};

export default function Printables() {
  const list = devices.filter((d) => d.printable).map((d) => ({ d, has: publicFileExists(d.printable!.file), v: deviceView(d) }));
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
          {shown.map(({ d, has, v }) => {
            const ins = visible(d.printable!.instructions);
            return (
              <li key={d.id} id={d.id} className="printable">
                <div className="printable-art"><DeviceArt device={d.art} /></div>
                <div className="stack">
                  <h2 style={{ fontSize: 20 }}>{d.name}</h2>
                  {has ? (
                    <a className="btn btn-small" href={d.printable!.file} download>
                      Download PDF
                    </a>
                  ) : (
                    <p className="small err">PDF not uploaded yet: add {d.printable!.file} under /public <Draft /></p>
                  )}
                  {ins && (
                    <details>
                      <summary className="small">Printing instructions{ins.isDraft && <Draft />}</summary>
                      <ol className="small">{ins.value.map((s) => <li key={s}>{s}</li>)}</ol>
                    </details>
                  )}
                  {v.physical === "on-sale" && (
                    <Link className="link-arrow small" href={`/shop/${d.id}`}>Vinyl version available</Link>
                  )}
                </div>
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
