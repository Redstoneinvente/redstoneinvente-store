"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ColorwayOption = { sku: string; colorway: string; name: string; tone: string; note?: string; price?: string };

/**
 * Colourway selection. Every colourway's price, gallery and buy box is already
 * in the page (marked data-v="<sku>"); this shows one and hides the rest, and
 * keeps ?colorway= in the URL so links and refreshes land on the same choice.
 * Light/Dark get a physical-feeling toggle; other colourways are chips.
 * Links work without JavaScript.
 */
export function ColorwayPicker({ options, initial, path }: { options: ColorwayOption[]; initial: string; path: string }) {
  const [sku, setSku] = useState(initial);
  const [bump, setBump] = useState(0);
  const root = useRef<HTMLFieldSetElement>(null);
  const light = options.find((o) => o.colorway === "light");
  const dark = options.find((o) => o.colorway === "dark");
  const glow = options.find((o) => o.colorway === "glow");
  const others = options.filter((o) => o !== light && o !== dark && o !== glow);
  const current = options.find((o) => o.sku === sku) ?? options[0];

  const apply = useCallback(
    (next: string, opts: { push?: boolean; feel?: boolean } = {}) => {
      const o = options.find((x) => x.sku === next);
      if (!o) return;
      const scope = root.current?.closest(".pdp-root") ?? document;
      scope.querySelectorAll<HTMLElement>("[data-v]").forEach((el) => {
        el.hidden = el.dataset.v !== next;
      });
      setSku(next);
      if (opts.push !== false) history.replaceState(history.state, "", `${location.pathname}?colorway=${o.colorway}${location.hash}`);
      if (opts.feel) {
        setBump((b) => b + 1);
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(12);
      }
    },
    [options],
  );

  // Static hosting serves the same HTML for every ?colorway=; honour the URL on load.
  useEffect(() => {
    const want = new URLSearchParams(location.search).get("colorway");
    const o = options.find((x) => x.colorway === want);
    if (o && o.sku !== initial) apply(o.sku, { push: false });
  }, [apply, initial, options]);

  const pick = (o: ColorwayOption) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    apply(o.sku, { feel: true });
  };

  const isDark = !!dark && sku === dark.sku;
  const onToggleSide = light && dark ? (sku === light.sku ? "light" : sku === dark.sku ? "dark" : "none") : null;

  return (
    <fieldset className="choices colorways" ref={root}>
      <legend>
        Colourway: <span aria-live="polite">{current.name}</span>
      </legend>
      {light && dark && (
        <div className={`tswitch-row is-${onToggleSide}`}>
          <a href={`${path}?colorway=light`} onClick={pick(light)} className="tswitch-label" aria-current={sku === light.sku ? "true" : undefined}>
            Light{light.note && <span className="oos">{light.note}</span>}
          </a>
          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label="Dark colourway"
            className="tswitch"
            data-bump={bump % 2}
            style={{ ["--t-light" as string]: light.tone, ["--t-dark" as string]: dark.tone }}
            onClick={() => apply(isDark ? light.sku : dark.sku, { feel: true })}
          >
            <span className="tswitch-track" aria-hidden="true">
              <svg className="ic ic-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></svg>
              <svg className="ic ic-moon" viewBox="0 0 24 24"><path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1Z" /></svg>
            </span>
            <span className="tswitch-knob" aria-hidden="true"><span className="tswitch-grip" /></span>
          </button>
          <a href={`${path}?colorway=dark`} onClick={pick(dark)} className="tswitch-label" aria-current={sku === dark.sku ? "true" : undefined}>
            Dark{dark.note && <span className="oos">{dark.note}</span>}
          </a>
        </div>
      )}
      {glow && (
        <a href={`${path}?colorway=glow`} onClick={pick(glow)} className="glow-pick" aria-current={glow.sku === sku ? "true" : undefined}>
          <span className="glow-pick-sw" aria-hidden="true" />
          <span className="glow-pick-text">
            <span className="glow-pick-name">{glow.name}{glow.note && <span className="oos">{glow.note}</span>}</span>
            <span className="glow-pick-meta">Special edition · LED strips glow in the dark</span>
          </span>
          {glow.price && <span className="glow-pick-price">{glow.price}</span>}
        </a>
      )}
      {others.length > 0 && (
        <div className="colorway-others">
          {light && dark && <span className="small muted">Also in</span>}
          {others.map((o) => (
            <a key={o.sku} href={`${path}?colorway=${o.colorway}`} onClick={pick(o)} className="choice" aria-current={o.sku === sku ? "true" : undefined}>
              <span className="sw" style={{ background: o.tone }} aria-hidden="true" />
              {o.name}
              {o.note && <span className="oos">{o.note}</span>}
            </a>
          ))}
        </div>
      )}
    </fieldset>
  );
}
