import { useId } from "react";
import type { DeviceId } from "@/config/catalog";

/**
 * Rear views of Xperia models, from Redstoneinvente's own line drawings
 * (XperiVerdict, Resources/Images/Devices). Geometry is kept as drawn: body
 * outline, camera module, lenses, flash/sensors and the red-marked detail.
 * These are illustrations, not product photos, and are labelled as such.
 */

type Shape =
  | { t: "rect"; x: number; y: number; w: number; h: number; rx?: number }
  | { t: "circle"; cx: number; cy: number; r: number }
  | { t: "path"; d: string };

type Geometry = {
  w: number;
  h: number;
  module: { x: number; y: number; w: number; h: number; rx: number };
  lenses: { cx: number; cy: number; glass: number; ring: number }[];
  details: Shape[];
  accent: Shape;
};

const SHUTTER_PATH_VII =
  "M38.53 131.29c.46.2 1.1.48 1.83.77 1.43.57 3.23 1.22 4.56 1.43 1.32.22 3.02.21 4.35.16.67-.02 1.27-.06 1.69-.1l.14-.01v4.07l-.18.05c-.35.08-.88.19-1.56.28-1.37.18-3.35.31-5.81.06-2.37-.24-4.15-1.3-5.35-2.32-.6-.5-1.05-1-1.34-1.36l-.27-.34 1.62-2.83.33.14Z";

export const GEOMETRY: Record<DeviceId, Geometry> = {
  "xperia-1-vi": {
    w: 271,
    h: 584,
    module: { x: 21.7, y: 19.2, w: 57, h: 195, rx: 28.5 },
    lenses: [
      { cx: 50.26, cy: 49.9, glass: 15.7, ring: 23.3 },
      { cx: 50.19, cy: 114.3, glass: 15, ring: 22.2 },
      { cx: 50.19, cy: 187.2, glass: 17.9, ring: 22.2 },
    ],
    details: [
      { t: "circle", cx: 63.5, cy: 82.5, r: 3 },
      { t: "circle", cx: 37.14, cy: 82.38, r: 6.27 },
      { t: "rect", x: 32.62, y: 146.42, w: 20.68, h: 6.45 },
      { t: "rect", x: 129.98, y: 144.62, w: 11.9, h: 11.01 },
    ],
    accent: { t: "rect", x: 54.3, y: 146.42, w: 13.45, h: 6.45 },
  },
  "xperia-1-v": {
    w: 270,
    h: 627,
    module: { x: 21.5, y: 20.5, w: 57, h: 195, rx: 28.5 },
    lenses: [
      { cx: 50, cy: 49.2, glass: 15.5, ring: 23 },
      { cx: 50, cy: 115.2, glass: 15.5, ring: 23 },
      { cx: 50, cy: 187, glass: 18.5, ring: 23 },
    ],
    details: [
      { t: "circle", cx: 63.95, cy: 81.95, r: 4.45 },
      { t: "circle", cx: 37, cy: 82, r: 6.5 },
      { t: "rect", x: 32.5, y: 147.5, w: 20.6, h: 7 },
      { t: "rect", x: 129.5, y: 144.5, w: 11.86, h: 11.9 },
    ],
    accent: { t: "rect", x: 54.1, y: 147.5, w: 13.4, h: 7 },
  },
  "xperia-1-iv": {
    w: 270,
    h: 627,
    module: { x: 22.5, y: 39.5, w: 47, h: 180, rx: 23.5 },
    lenses: [
      { cx: 45.81, cy: 63.9, glass: 10, ring: 14.8 },
      { cx: 45.81, cy: 108.9, glass: 10, ring: 14.8 },
      { cx: 46.5, cy: 195.1, glass: 11, ring: 16.5 },
    ],
    details: [
      { t: "circle", cx: 34.95, cy: 25.95, r: 4.45 },
      { t: "circle", cx: 58, cy: 26, r: 6.5 },
      { t: "circle", cx: 39, cy: 150, r: 5.5 },
      { t: "rect", x: 51.5, y: 144.5, w: 11, h: 11 },
      { t: "rect", x: 32.5, y: 129.5, w: 17, h: 6 },
      { t: "rect", x: 129.5, y: 103.5, w: 11.86, h: 11.9 },
    ],
    accent: { t: "rect", x: 50.5, y: 129.5, w: 11, h: 6 },
  },
  "xperia-1-vii": {
    w: 271,
    h: 584,
    module: { x: 18.5, y: 20.5, w: 60, h: 197, rx: 29 },
    lenses: [
      { cx: 48.99, cy: 51.2, glass: 18.8, ring: 28 },
      { cx: 48.65, cy: 112.8, glass: 18.6, ring: 27.6 },
      { cx: 48.86, cy: 187.5, glass: 22, ring: 27.5 },
    ],
    details: [
      { t: "circle", cx: 35.77, cy: 151.77, r: 6.27 },
      { t: "circle", cx: 60.77, cy: 151.77, r: 6.27 },
      { t: "rect", x: 43.5, y: 81.5, w: 10, h: 4, rx: 2 },
      { t: "path", d: SHUTTER_PATH_VII },
      { t: "rect", x: 129.98, y: 144.62, w: 11.9, h: 11.01 },
    ],
    accent: { t: "path", d: "M61.5 134.14 52.1 137.3v-3.94l9.4-3.16v3.94Z" },
  },
  "xperia-1-viii": {
    w: 271,
    h: 584,
    module: { x: 14.5, y: 11.5, w: 69, h: 225, rx: 34.5 },
    lenses: [
      { cx: 49.01, cy: 46.3, glass: 20.8, ring: 31 },
      { cx: 49.01, cy: 119.4, glass: 20.8, ring: 31 },
      { cx: 49.01, cy: 202, glass: 24.8, ring: 31 },
    ],
    details: [
      { t: "circle", cx: 36.77, cy: 161.77, r: 6.27 },
      { t: "circle", cx: 61.77, cy: 161.77, r: 6.27 },
      { t: "rect", x: 43.5, y: 81.5, w: 10, h: 4, rx: 2 },
      { t: "path", d: SHUTTER_PATH_VII.replace("M38.53 131.29", "M38.53 140.79") },
      { t: "rect", x: 129.98, y: 144.62, w: 11.9, h: 11.01 },
    ],
    accent: { t: "path", d: "M61.5 143.64 52.1 146.8v-3.94l9.4-3.16v3.94Z" },
  },
};

function draw(s: Shape, props: React.SVGProps<SVGElement>) {
  const p = props as Record<string, unknown>;
  if (s.t === "rect") return <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} {...p} />;
  if (s.t === "circle") return <circle cx={s.cx} cy={s.cy} r={s.r} {...p} />;
  return <path d={s.d} {...p} />;
}

/** Relative luminance check so details stay visible on light and dark tones. */
function isLight(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
}

export type DeviceArtProps = {
  device: DeviceId;
  mode?: "line" | "render" | "coverage";
  tone?: string;
  crop?: "full" | "camera";
  className?: string;
  /** Accessible description. Omit (decorative) when a caption already describes it. */
  title?: string;
};

export function DeviceArt({ device, mode = "line", tone = "#1E1E1F", crop = "full", className, title }: DeviceArtProps) {
  const id = useId().replace(/:/g, "");
  const g = GEOMETRY[device];
  const m = g.module;
  const pad = 6;
  const viewBox =
    crop === "camera"
      ? `${m.x - 18} ${Math.max(0, m.y - 16)} ${m.w + 120} ${m.h + 34}`
      : `${-pad} ${-pad} ${g.w + pad * 2} ${g.h + pad * 2}`;
  const a11y = title ? { role: "img", "aria-label": title } : { "aria-hidden": true };

  if (mode === "line" || mode === "coverage") {
    return (
      <svg viewBox={viewBox} className={className} {...a11y} fill="none" stroke="currentColor">
        {mode === "coverage" && (
          <>
            <defs>
              <pattern id={`h${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="7" stroke="var(--accent)" strokeWidth="2.2" />
              </pattern>
              <mask id={`m${id}`}>
                <rect x="4" y="4" width={g.w - 8} height={g.h - 8} rx="16" fill="white" />
                <rect x={m.x - 3} y={m.y - 3} width={m.w + 6} height={m.h + 6} rx={m.rx + 3} fill="black" />
              </mask>
            </defs>
            <rect x="0" y="0" width={g.w} height={g.h} fill={`url(#h${id})`} mask={`url(#m${id})`} stroke="none" opacity="0.55" />
          </>
        )}
        <rect x="2" y="2" width={g.w - 4} height={g.h - 4} rx="18" strokeWidth="3" />
        <rect x={m.x} y={m.y} width={m.w} height={m.h} rx={m.rx} strokeWidth="2.5" />
        {g.lenses.map((l, i) => (
          <g key={i}>
            <circle cx={l.cx} cy={l.cy} r={l.ring} strokeWidth="1.8" />
            <circle cx={l.cx} cy={l.cy} r={l.glass} strokeWidth="1" />
          </g>
        ))}
        {g.details.map((s, i) => <g key={i}>{draw(s, { strokeWidth: 1 })}</g>)}
        {draw(g.accent, { stroke: "var(--accent)", strokeWidth: 1.4 })}
      </svg>
    );
  }

  // Render: placeholder product view. Solid tone only; never invents artwork.
  const light = isLight(tone);
  const edge = light ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.14)";
  return (
    <svg viewBox={viewBox} className={className} {...a11y}>
      <defs>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={light ? 0.5 : 0.1} />
          <stop offset=".45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={light ? 0.08 : 0.25} />
        </linearGradient>
        <linearGradient id={`k${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2b2b2d" />
          <stop offset="1" stopColor="#101011" />
        </linearGradient>
        <radialGradient id={`l${id}`} cx=".38" cy=".34" r=".7">
          <stop offset="0" stopColor="#3a4250" />
          <stop offset=".45" stopColor="#0b0d12" />
          <stop offset="1" stopColor="#020203" />
        </radialGradient>
      </defs>
      {/* body */}
      <rect x="0" y="0" width={g.w} height={g.h} rx="20" fill={tone} />
      <rect x="0" y="0" width={g.w} height={g.h} rx="20" fill={`url(#s${id})`} />
      <rect x="1" y="1" width={g.w - 2} height={g.h - 2} rx="19" fill="none" stroke={edge} strokeWidth="2" />
      {/* camera module (not covered by the skin) */}
      <rect x={m.x} y={m.y} width={m.w} height={m.h} rx={m.rx} fill={`url(#k${id})`} />
      <rect x={m.x + 1} y={m.y + 1} width={m.w - 2} height={m.h - 2} rx={m.rx - 1} fill="none" stroke="rgba(255,255,255,.12)" />
      {g.lenses.map((l, i) => (
        <g key={i}>
          <circle cx={l.cx} cy={l.cy} r={l.ring} fill="#1a1a1b" stroke="#55565a" strokeWidth="1.6" />
          <circle cx={l.cx} cy={l.cy} r={l.glass} fill={`url(#l${id})`} />
          <circle cx={l.cx - l.glass * 0.35} cy={l.cy - l.glass * 0.35} r={l.glass * 0.16} fill="#fff" opacity=".22" />
        </g>
      ))}
      {g.details.slice(0, -1).map((s, i) => <g key={i}>{draw(s, { fill: "#d9d6cf", opacity: 0.55 })}</g>)}
      {draw(g.accent, { fill: "#b3261e" })}
      {/* logo / NFC mark sits on the body */}
      {draw(g.details[g.details.length - 1], { fill: "none", stroke: light ? "rgba(0,0,0,.25)" : "rgba(255,255,255,.22)" })}
    </svg>
  );
}
