"use client";

import { useEffect, useId, useRef } from "react";
import type { DeviceId } from "@/config/catalog";
import renderData from "@/config/render-data.json";
import { withBase } from "@/lib/base";
import { GEOMETRY } from "./device-art";

type Box = { x: number; y: number; w: number; h: number };
type RenderInfo = { aspect: number; body: Box; radius: number; camera: Box | null; cameraBlock: Box | null; art: boolean };
const DATA = renderData as Record<DeviceId, RenderInfo>;

export type PhoneRenderProps = {
  device: DeviceId;
  /** Skin layer (public path). Null renders the bare phone in `tone`. */
  skin?: string | null;
  /** Lights-off layer for glow finishes; shown when an ancestor has data-lights="off". */
  night?: string | null;
  tone?: string;
  /** Follows the pointer with a gentle tilt and moving highlight. */
  interactive?: boolean;
  /** Zoom into the camera module. */
  crop?: "camera";
  priority?: boolean;
  label?: string;
  className?: string;
};

/**
 * A rendered rear view: phone back and camera module from Redstoneinvente's
 * line drawings, with the skin layer cut from the actual artwork on top.
 * Lenses are drawn only where the artwork has a camera cutout that matches the
 * drawing (1 IV, 1 VI) or no artwork exists (1 V, 1 VII outline renders).
 */
export function PhoneRender({ device, skin, night, tone = "#1c1c1e", interactive, crop, priority, label, className }: PhoneRenderProps) {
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
  const pct = (v: number, of: number, o: number) => `${(((v - o) / of) * 100).toFixed(3)}%`;
  // Layers placed in the same box as the SVG viewBox.
  const layer = { left: pct(0, vw, vx), top: pct(0, vh, vy), width: `${((W / vw) * 100).toFixed(3)}%`, height: `${((H / vh) * 100).toFixed(3)}%` };

  return (
    <div
      ref={ref}
      className={`pr${crop ? " pr-crop" : ""}${className ? ` ${className}` : ""}`}
      style={{ aspectRatio: `${vw} / ${vh}` }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <div className="pr-tilt">
        <svg className="pr-base" viewBox={view} aria-hidden="true">
          <defs>
            <linearGradient id={`bk${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#2a2a2e" />
              <stop offset=".55" stopColor="#141416" />
              <stop offset="1" stopColor="#0b0b0c" />
            </linearGradient>
            <linearGradient id={`fr${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8d8d93" />
              <stop offset=".3" stopColor="#3b3b40" />
              <stop offset=".7" stopColor="#2a2a2e" />
              <stop offset="1" stopColor="#6c6c72" />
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
          <rect x={body.x - 4} y={body.y - 4} width={body.w + 8} height={body.h + 8} rx={body.r + 4} fill={`url(#fr${id})`} />
          <rect x={body.x} y={body.y} width={body.w} height={body.h} rx={body.r} fill={skin ? `url(#bk${id})` : tone} />
          {cam && (
            <g>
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
        <span className="pr-gloss" style={{ ...layer, borderRadius: `${(body.r / W) * 100}% / ${(body.r / H) * 100}%` }} />
      </div>
    </div>
  );
}
