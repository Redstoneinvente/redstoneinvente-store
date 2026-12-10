"use client";

import { useEffect, useId, useRef } from "react";
import { PHONE_COLORS, type DeviceId } from "@/config/catalog";
import renderData from "@/config/render-data.json";
import { withBase } from "@/lib/base";
import { GEOMETRY } from "./device-art";

type Box = { x: number; y: number; w: number; h: number };
type RenderInfo = { aspect: number; body: Box; radius: number; camera: Box | null; cameraBlock: Box | null; art: boolean; island?: boolean };

/**
 * 1 VIII: a raised square camera island in the top-left corner, filling the
 * square the artwork cuts out. Lens layout from launch coverage (May 2026):
 * two lenses side by side on top, one below. The flash position isn't
 * confirmed, so it isn't drawn. Positions are fractions of the island.
 */
const ISLAND = {
  inset: 0.035,
  radius: 0.2,
  lenses: [
    { x: 0.3, y: 0.3 },
    { x: 0.7, y: 0.3 },
    { x: 0.3, y: 0.7 },
  ],
  lensR: 0.165,
};
const ISLAND_SLABS = 7;
const DATA = renderData as Record<DeviceId, RenderInfo>;

export type PhoneRenderProps = {
  device: DeviceId;
  /** Skin layer (public path). Null renders the bare phone in `tone`. */
  skin?: string | null;
  /** Lights-off layer for glow finishes; shown when an ancestor has data-lights="off". */
  night?: string | null;
  tone?: string;
  /** The phone's own colour (frame, back, camera surround). Defaults to the model's first colour;
   *  a --dev custom property on an ancestor (the colour picker) overrides it. */
  color?: string;
  /** Follows the pointer with a gentle tilt and moving highlight. */
  interactive?: boolean;
  /** Zoom into the camera module. */
  crop?: "camera";
  priority?: boolean;
  label?: string;
  className?: string;
};

/**
 * A rendered rear view of the phone: frame, side thickness, back and camera
 * module in the phone's colour, from Redstoneinvente's line drawings, with the
 * skin layer cut from the actual artwork on top.
 * Lenses are drawn only where the artwork has a camera cutout that matches the
 * drawing (1 IV, 1 VI) or no artwork exists (1 V, 1 VII outline renders).
 */
const SLABS = 9;
const DEV = "var(--dev, var(--dev-default))";

export function PhoneRender({ device, skin, night, tone = "#1c1c1e", color, interactive, crop, priority, label, className }: PhoneRenderProps) {
  const info = DATA[device];
  const g = GEOMETRY[device];
  const ref = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, "");

  useEffect(() => {
    const el = ref.current;
    if (!el || !interactive) return;
    if (!matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--ry", `${(x * 16).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
        el.style.setProperty("--gx", `${(50 + x * 90).toFixed(1)}%`);
        el.style.setProperty("--gy", `${(50 + y * 90).toFixed(1)}%`);
        el.dataset.live = "1";
      });
    };
    const leave = () => {
      cancelAnimationFrame(raf);
      el.dataset.live = "";
      for (const p of ["--ry", "--rx", "--gx", "--gy"]) el.style.removeProperty(p);
    };
    const target = (el.closest("[data-tilt-zone]") as HTMLElement | null) ?? el;
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerleave", leave);
    return () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, [interactive]);

  // Coordinates: 1000 units across the full layer.
  const W = 1000;
  const H = W / info.aspect;
  const b = info.body;
  const body = { x: b.x * W, y: b.y * H, w: b.w * W, h: b.h * H, r: info.radius * b.w * W };
  const s = body.w / g.w; // drawing units -> layer units
  const cam = info.camera;
  const m = g.module;
  const mcx = m.x + m.w / 2;
  const mcy = m.y + m.h / 2;
  const ccx = cam ? (cam.x + cam.w / 2) * W : 0;
  const ccy = cam ? (cam.y + cam.h / 2) * H : 0;
  const at = (x: number, y: number) => ({ x: ccx + (x - mcx) * s, y: ccy + (y - mcy) * s });
  const inModule = (x: number, y: number) => x > m.x && x < m.x + m.w && y > m.y && y < m.y + m.h;

  const view = crop === "camera" && cam
    ? `${(cam.x - 0.04) * W} ${(cam.y - 0.02) * H} ${cam.w * W + 0.5 * W} ${cam.h * H + 0.06 * H}`
    : `0 0 ${W} ${H}`;
  const [vx, vy, vw, vh] = view.split(" ").map(Number);
  const FR = 9; // visible frame, in layer units
  const pct = (v: number, of: number, o: number) => `${(((v - o) / of) * 100).toFixed(3)}%`;
  // Layers placed in the same box as the SVG viewBox.
  const layer = { left: pct(0, vw, vx), top: pct(0, vh, vy), width: `${((W / vw) * 100).toFixed(3)}%`, height: `${((H / vh) * 100).toFixed(3)}%` };

  return (
    <div
      ref={ref}
      className={`pr${crop ? " pr-crop" : ""}${className ? ` ${className}` : ""}`}
      style={{ aspectRatio: `${vw} / ${vh}`, ["--dev-default" as string]: color ?? PHONE_COLORS[device][0].hex }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <div className="pr-tilt">
        {!crop &&
          // Side thickness: stacked copies of the outline behind the back, in the frame colour.
          Array.from({ length: SLABS }, (_, k) => (
            <span
              key={k}
              className="pr-slab"
              style={{
                left: pct(body.x - FR, vw, vx),
                top: pct(body.y - FR, vh, vy),
                width: `${(((body.w + 2 * FR) / vw) * 100).toFixed(3)}%`,
                height: `${(((body.h + 2 * FR) / vh) * 100).toFixed(3)}%`,
                borderRadius: `${(((body.r + FR) / (body.w + 2 * FR)) * 100).toFixed(2)}% / ${(((body.r + FR) / (body.h + 2 * FR)) * 100).toFixed(2)}%`,
                ["--k" as string]: k + 1,
              }}
            />
          ))}
        <svg className="pr-base" viewBox={view} aria-hidden="true">
          <defs>
            <linearGradient id={`bk${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#2a2a2e" />
              <stop offset=".55" stopColor="#141416" />
              <stop offset="1" stopColor="#0b0b0c" />
            </linearGradient>
            {/* frame shading, laid over the phone colour */}
            <linearGradient id={`fr${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".55" />
              <stop offset=".28" stopColor="#fff" stopOpacity=".05" />
              <stop offset=".62" stopColor="#000" stopOpacity=".35" />
              <stop offset="1" stopColor="#fff" stopOpacity=".3" />
            </linearGradient>
            <linearGradient id={`bs${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".16" />
              <stop offset=".5" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity=".28" />
            </linearGradient>
            <linearGradient id={`md${id}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#2e2e33" />
              <stop offset="1" stopColor="#101012" />
            </linearGradient>
            <radialGradient id={`gl${id}`} cx=".36" cy=".32" r=".75">
              <stop offset="0" stopColor="#4a5566" />
              <stop offset=".42" stopColor="#0c0f15" />
              <stop offset="1" stopColor="#020203" />
            </radialGradient>
          </defs>
          {/* frame + glass back */}
          <rect x={body.x - FR} y={body.y - FR} width={body.w + 2 * FR} height={body.h + 2 * FR} rx={body.r + FR} style={{ fill: DEV }} />
          <rect x={body.x - FR} y={body.y - FR} width={body.w + 2 * FR} height={body.h + 2 * FR} rx={body.r + FR} fill={`url(#fr${id})`} />
          <rect x={body.x - FR * 0.25} y={body.y - FR * 0.25} width={body.w + FR * 0.5} height={body.h + FR * 0.5} rx={body.r + FR * 0.25} fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="1.5" />
          {/* the phone's back glass; shows around the skin and through the camera cutout */}
          <rect x={body.x} y={body.y} width={body.w} height={body.h} rx={body.r} style={{ fill: skin ? DEV : tone }} />
          <rect x={body.x} y={body.y} width={body.w} height={body.h} rx={body.r} fill={`url(#bs${id})`} />
          {cam && !info.island && (
            <g>
              {(() => { const p = at(m.x, m.y); const o = 7; return <rect x={p.x - o} y={p.y - o} width={m.w * s + 2 * o} height={m.h * s + 2 * o} rx={m.rx * s + o} style={{ fill: DEV }} stroke="#000" strokeOpacity=".3" strokeWidth="1.5" />; })()}
              <rect {...(() => { const p = at(m.x, m.y); return { x: p.x, y: p.y }; })()} width={m.w * s} height={m.h * s} rx={m.rx * s} fill={`url(#md${id})`} />
              <rect {...(() => { const p = at(m.x, m.y); return { x: p.x + 2, y: p.y + 2 }; })()} width={m.w * s - 4} height={m.h * s - 4} rx={m.rx * s - 2} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="2" />
              {g.lenses.map((l, i) => {
                const c = at(l.cx, l.cy);
                return (
                  <g key={i}>
                    <circle cx={c.x} cy={c.y} r={l.ring * s} fill="#18181a" stroke="#6a6b70" strokeWidth={2.4} />
                    <circle cx={c.x} cy={c.y} r={l.glass * s} fill={`url(#gl${id})`} />
                    <circle cx={c.x} cy={c.y} r={l.glass * s * 0.55} fill="none" stroke="rgba(120,140,190,.18)" strokeWidth="2" />
                    <ellipse cx={c.x - l.glass * s * 0.34} cy={c.y - l.glass * s * 0.38} rx={l.glass * s * 0.2} ry={l.glass * s * 0.12} fill="#fff" opacity=".28" transform={`rotate(-35 ${c.x - l.glass * s * 0.34} ${c.y - l.glass * s * 0.38})`} />
                  </g>
                );
              })}
              {g.details
                .filter((d) => d.t === "circle" && inModule(d.cx, d.cy))
                .map((d, i) => {
                  if (d.t !== "circle") return null;
                  const c = at(d.cx, d.cy);
                  return <circle key={i} cx={c.x} cy={c.y} r={d.r * s} fill="#cfccc4" opacity=".7" />;
                })}
            </g>
          )}
        </svg>
        {skin && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="pr-skin" src={withBase(skin)} alt="" style={layer} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" draggable={false} />
        )}
        {night && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="pr-night" src={withBase(night)} alt="" style={layer} loading="lazy" decoding="async" draggable={false} />
        )}
        {cam && info.island && (() => {
          const i = ISLAND.inset * cam.w * W;
          const box = { x: cam.x * W + i, y: cam.y * H + i, w: cam.w * W - 2 * i, h: cam.h * H - 2 * i };
          const place = { left: pct(box.x, vw, vx), top: pct(box.y, vh, vy), width: `${((box.w / vw) * 100).toFixed(3)}%`, height: `${((box.h / vh) * 100).toFixed(3)}%` };
          const r = ISLAND.radius * box.w;
          const radius = `${((r / box.w) * 100).toFixed(2)}% / ${((r / box.h) * 100).toFixed(2)}%`;
          const fh = 100 * (box.h / box.w);
          return (
            <>
              {Array.from({ length: ISLAND_SLABS }, (_, k) => (
                <span key={k} className="pr-island-slab" style={{ ...place, borderRadius: radius, ["--k" as string]: k }} />
              ))}
              <svg className="pr-island" viewBox={`0 0 100 ${fh}`} style={{ ...place, ["--k" as string]: ISLAND_SLABS }} aria-hidden="true">
                <defs>
                  <linearGradient id={`is${id}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff" stopOpacity=".22" />
                    <stop offset=".45" stopColor="#fff" stopOpacity="0" />
                    <stop offset="1" stopColor="#000" stopOpacity=".3" />
                  </linearGradient>
                  <radialGradient id={`il${id}`} cx=".36" cy=".32" r=".75">
                    <stop offset="0" stopColor="#4a5566" />
                    <stop offset=".42" stopColor="#0c0f15" />
                    <stop offset="1" stopColor="#020203" />
                  </radialGradient>
                </defs>
                <rect x="0" y="0" width="100" height={fh} rx={ISLAND.radius * 100} style={{ fill: DEV }} />
                <rect x="0" y="0" width="100" height={fh} rx={ISLAND.radius * 100} fill={`url(#is${id})`} />
                <rect x="1" y="1" width="98" height={fh - 2} rx={ISLAND.radius * 100 - 1} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth=".8" />
                {ISLAND.lenses.map((l, n) => {
                  const cx = l.x * 100;
                  const cy = l.y * fh;
                  const R = ISLAND.lensR * 100;
                  return (
                    <g key={n}>
                      <circle cx={cx} cy={cy} r={R} fill="#121214" stroke="#000" strokeOpacity=".5" strokeWidth=".8" />
                      <circle cx={cx} cy={cy} r={R * 0.86} fill="none" stroke="#7a7b80" strokeWidth="1.1" />
                      <circle cx={cx} cy={cy} r={R * 0.7} fill={`url(#il${id})`} />
                      <circle cx={cx} cy={cy} r={R * 0.38} fill="none" stroke="rgba(120,140,190,.22)" strokeWidth=".8" />
                      <ellipse cx={cx - R * 0.24} cy={cy - R * 0.27} rx={R * 0.15} ry={R * 0.09} fill="#fff" opacity=".3" transform={`rotate(-35 ${cx - R * 0.24} ${cy - R * 0.27})`} />
                    </g>
                  );
                })}
              </svg>
            </>
          );
        })()}
        <span className="pr-gloss" style={{ ...layer, borderRadius: `${(body.r / W) * 100}% / ${(body.r / H) * 100}%` }} />
      </div>
    </div>
  );
}
