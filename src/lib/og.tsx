import { ImageResponse } from "next/og";
import { GEOMETRY } from "@/components/device-art";
import type { DeviceId } from "@/config/catalog";

export const ogSize = { width: 1200, height: 630 };

/** Line drawing of a device as an SVG data URI (for share images). */
function deviceSvg(id: DeviceId, ink = "#121212", fill = "none") {
  const g = GEOMETRY[id];
  const m = g.module;
  const shape = (s: (typeof g.details)[number], attrs: string) =>
    s.t === "rect"
      ? `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.rx ?? 0}" ${attrs}/>`
      : s.t === "circle"
        ? `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" ${attrs}/>`
        : `<path d="${s.d}" ${attrs}/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 ${g.w + 12} ${g.h + 12}" fill="none" stroke="${ink}">
<rect x="2" y="2" width="${g.w - 4}" height="${g.h - 4}" rx="18" stroke-width="3" fill="${fill}"/>
<rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" rx="${m.rx}" stroke-width="2.5" fill="#1a1a1b"/>
${g.lenses.map((l) => `<circle cx="${l.cx}" cy="${l.cy}" r="${l.ring}" stroke="#666" stroke-width="1.8"/><circle cx="${l.cx}" cy="${l.cy}" r="${l.glass}" fill="#05070a" stroke="#444"/>`).join("")}
${shape(g.accent, 'fill="#b3261e" stroke="none"')}
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export function ogImage({ title, subtitle, device, tones }: { title: string; subtitle: string; device: DeviceId; tones: string[] }) {
  const g = GEOMETRY[device];
  const h = 520;
  const w = Math.round((h * g.w) / g.h);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#e6e3dc", padding: "64px 72px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, paddingRight: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 700, color: "#121212", letterSpacing: -1 }}>
            <div style={{ width: 12, height: 26, borderRadius: 6, background: "#b3261e" }} />
            Redstoneinvente
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: 64, fontWeight: 700, color: "#121212", lineHeight: 1.04, letterSpacing: -2 }}>{title}</div>
            <div style={{ fontSize: 30, color: "#4a4945" }}>{subtitle}</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 20, marginBottom: -140 }}>
          {tones.map((t, i) => (
            <img key={i} src={deviceSvg(device, "#121212", t)} width={w * 0.82} height={h * 0.82} style={{ marginBottom: i === 1 ? 40 : 0 }} alt="" />
          ))}
        </div>
      </div>
    ),
    ogSize,
  );
}
