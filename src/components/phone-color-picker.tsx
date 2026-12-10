"use client";

import { useEffect, useRef, useState } from "react";
import type { PhoneColor } from "@/config/catalog";

/**
 * Preview the skin on the customer's own phone colour. Sets --dev on the
 * nearest .pdp (every render inside picks it up) and remembers the choice per
 * model. Cosmetic only: the skin ordered is the same whatever the phone colour.
 */
export function PhoneColorPicker({ device, colors }: { device: string; colors: PhoneColor[] }) {
  const [id, setId] = useState(colors[0].id);
  const root = useRef<HTMLFieldSetElement>(null);
  const key = `ri-phone-color:${device}`;

  const apply = (c: PhoneColor, save = true) => {
    setId(c.id);
    root.current?.closest<HTMLElement>(".pdp")?.style.setProperty("--dev", c.hex);
    if (save) {
      try {
        localStorage.setItem(key, c.id);
      } catch {}
    }
  };

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(key);
    } catch {}
    const c = colors.find((x) => x.id === saved);
    if (c) apply(c, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = colors.find((c) => c.id === id) ?? colors[0];
  return (
    <fieldset className="choices phone-colors" ref={root}>
      <legend>
        Your phone: <span aria-live="polite">{current.name}</span>
      </legend>
      <div className="pc-row" role="radiogroup" aria-label="Phone colour, for the preview">
        {colors.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={c.id === id}
            aria-label={c.name}
            title={c.name}
            className="pc"
            style={{ ["--c" as string]: c.hex }}
            onClick={() => {
              apply(c);
              if (!matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(8);
            }}
          />
        ))}
      </div>
      <p className="small muted">Preview only: the skin is the same for every phone colour.</p>
    </fieldset>
  );
}
