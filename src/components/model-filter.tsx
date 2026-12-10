"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FilterOption = { id: string; label: string; inStock: boolean };

/**
 * Model chips for the shop grid. Hides cards whose data-device doesn't match,
 * keeps ?model= in the URL (works on static hosting too).
 */
export function ModelFilter({ options }: { options: FilterOption[] }) {
  const [active, setActive] = useState<string>("all");
  const ref = useRef<HTMLDivElement>(null);

  const apply = useCallback((id: string, push = true) => {
    setActive(id);
    const scope = ref.current?.closest("[data-filter-scope]") ?? document;
    let shown = 0;
    scope.querySelectorAll<HTMLElement>("[data-device]").forEach((el) => {
      const hide = id !== "all" && el.dataset.device !== id;
      el.dataset.hidden = hide ? "true" : "false";
      if (!hide) shown++;
    });
    const count = scope.querySelector("[data-filter-count]");
    if (count) count.textContent = `${shown} ${shown === 1 ? "skin" : "skins"}`;
    if (push) {
      const u = new URL(location.href);
      if (id === "all") u.searchParams.delete("model");
      else u.searchParams.set("model", id);
      history.replaceState(history.state, "", u);
    }
  }, []);

  useEffect(() => {
    const want = new URLSearchParams(location.search).get("model");
    if (want && options.some((o) => o.id === want)) apply(want, false);
  }, [apply, options]);

  return (
    <div className="chips" ref={ref} role="group" aria-label="Filter by phone model">
      <button type="button" className="chip" aria-pressed={active === "all"} onClick={() => apply("all")}>All models</button>
      {options.map((o) => (
        <button key={o.id} type="button" className="chip" aria-pressed={active === o.id} onClick={() => apply(o.id)}>
          {o.inStock && <span className="dot" aria-hidden="true" />}
          {o.label}
          {o.inStock && <span className="sr-only">(in stock)</span>}
        </button>
      ))}
    </div>
  );
}
