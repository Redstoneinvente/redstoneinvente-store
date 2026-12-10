"use client";

import { useRef, useState } from "react";

/**
 * "Lights off" switch for Glow: sets data-lights on the nearest [data-lights]
 * ancestor (or, with target, on every element matching that selector), which
 * dims the stage and shows each render's glow layer.
 */
export function LightsSwitch({ hint = "See it glow", target }: { hint?: string; target?: string }) {
  const [off, setOff] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const flip = () => {
    const next = !off;
    setOff(next);
    const scopes = target ? Array.from(document.querySelectorAll<HTMLElement>(target)) : [ref.current?.closest<HTMLElement>("[data-lights]")];
    scopes.forEach((el) => el && (el.dataset.lights = next ? "off" : "on"));
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(12);
  };
  return (
    <div className="tswitch-row">
      <button type="button" className="tswitch-label" aria-pressed={!off} onClick={() => off && flip()}>
        Lights on
      </button>
      <button ref={ref} type="button" role="switch" aria-checked={off} aria-label="Lights off" className="tswitch lights" onClick={flip}>
        <span className="tswitch-track" aria-hidden="true">
          <svg className="ic ic-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></svg>
          <svg className="ic ic-moon" viewBox="0 0 24 24"><path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1Z" /></svg>
        </span>
        <span className="tswitch-knob" aria-hidden="true"><span className="tswitch-grip" /></span>
      </button>
      <button type="button" className="tswitch-label" aria-pressed={off} onClick={() => !off && flip()}>
        Lights off
      </button>
      <span className="sr-only" aria-live="polite">{off ? `Lights off. ${hint}.` : ""}</span>
    </div>
  );
}
