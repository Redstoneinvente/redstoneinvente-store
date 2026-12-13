"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = { sku: string; qty: number };
type Cart = {
  lines: CartLine[];
  ready: boolean;
  count: number;
  add: (sku: string, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
};

const KEY = "redstoneinvente-cart-v1";
const MAX = 10;
const Ctx = createContext<Cart | null>(null);

function read(): CartLine[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(v)) return [];
    const lines = new Map<string, number>();
    for (const l of v.slice(0, 50)) {
      if (typeof l?.sku === "string" && Number.isInteger(l.qty) && l.qty > 0)
        lines.set(l.sku, Math.min(MAX, l.qty));
    }
    return Array.from(lines, ([sku, qty]) => ({sku, qty}));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLines(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => (e.key === KEY || e.key === null) && setLines(read());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((fn: (l: CartLine[]) => CartLine[]) => {
    setLines((prev) => {
      const next = fn(prev).filter((l) => l.qty > 0);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Session only when storage is blocked. */ }
      return next;
    });
  }, []);

  const value = useMemo<Cart>(
    () => ({
      lines,
      ready,
      count: lines.reduce((a, l) => a + l.qty, 0),
      add: (sku, qty = 1) =>
        commit((p) =>
          p.some((l) => l.sku === sku)
            ? p.map((l) => (l.sku === sku ? { ...l, qty: Math.min(MAX, l.qty + qty) } : l))
            : [...p, { sku, qty: Math.min(MAX, qty) }],
        ),
      setQty: (sku, qty) => commit((p) => p.map((l) => (l.sku === sku ? { ...l, qty: Math.max(0, Math.min(MAX, qty)) } : l))),
      remove: (sku) => commit((p) => p.filter((l) => l.sku !== sku)),
      clear: () => commit(() => []),
    }),
    [lines, ready, commit],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}
