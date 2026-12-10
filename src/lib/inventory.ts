import type { DatabaseSync } from "node:sqlite";
import { variants } from "@/config/catalog";
import { soldOut } from "@/config/paypal-links";
import { LINKS_MODE } from "./base";
import { db } from "./db";

/** Display stock for the serverless PayPal-links store: PayPal holds the real counts. */
const LINKS_STOCK = 99;

export type Line = { sku: string; qty: number };

/** Make sure every catalog SKU has an inventory row (stock 0 by default). */
export function ensureInventoryRows(d: DatabaseSync = db()) {
  const ins = d.prepare("INSERT OR IGNORE INTO inventory (sku, on_hand, reserved) VALUES (?, 0, 0)");
  for (const v of variants) ins.run(v.sku);
}

export function stockLevels(d?: DatabaseSync): Record<string, { onHand: number; reserved: number; available: number }> {
  if (LINKS_MODE && !d)
    return Object.fromEntries(
      variants.map((v) => {
        const n = soldOut.includes(v.sku) ? 0 : LINKS_STOCK;
        return [v.sku, { onHand: n, reserved: 0, available: n }];
      }),
    );
  d ??= db();
  ensureInventoryRows(d);
  const rows = d.prepare("SELECT sku, on_hand, reserved FROM inventory").all() as {
    sku: string;
    on_hand: number;
    reserved: number;
  }[];
  const out: Record<string, { onHand: number; reserved: number; available: number }> = {};
  for (const r of rows)
    out[r.sku] = { onHand: r.on_hand, reserved: r.reserved, available: Math.max(0, r.on_hand - r.reserved) };
  return out;
}

export function available(sku: string, d: DatabaseSync = db()): number {
  return stockLevels(d)[sku]?.available ?? 0;
}

export function setOnHand(sku: string, onHand: number, d: DatabaseSync = db()) {
  if (!Number.isInteger(onHand) || onHand < 0) throw new Error("Stock must be a whole number ≥ 0");
  ensureInventoryRows(d);
  const r = d.prepare("SELECT reserved FROM inventory WHERE sku = ?").get(sku) as { reserved: number } | undefined;
  if (!r) throw new Error(`Unknown SKU ${sku}`);
  d.prepare("UPDATE inventory SET on_hand = ?, updated_at = datetime('now') WHERE sku = ?").run(onHand, sku);
}

/** Merge duplicate SKUs. */
export function mergeLines(lines: Line[]): Line[] {
  const m = new Map<string, number>();
  for (const l of lines) m.set(l.sku, (m.get(l.sku) ?? 0) + l.qty);
  return [...m].map(([sku, qty]) => ({ sku, qty }));
}

/** Must run inside tx(). Returns SKUs that could not be reserved (nothing is reserved then). */
export function reserve(d: DatabaseSync, lines: Line[]): { sku: string; available: number }[] {
  ensureInventoryRows(d);
  const conflicts: { sku: string; available: number }[] = [];
  for (const l of mergeLines(lines)) {
    const r = d.prepare("SELECT on_hand - reserved AS a FROM inventory WHERE sku = ?").get(l.sku) as { a: number } | undefined;
    const a = r?.a ?? 0;
    if (a < l.qty) conflicts.push({ sku: l.sku, available: Math.max(0, a) });
  }
  if (conflicts.length) return conflicts;
  const up = d.prepare("UPDATE inventory SET reserved = reserved + ?, updated_at = datetime('now') WHERE sku = ?");
  for (const l of mergeLines(lines)) up.run(l.qty, l.sku);
  return [];
}

/** Must run inside tx(). */
export function release(d: DatabaseSync, lines: Line[]) {
  const up = d.prepare("UPDATE inventory SET reserved = MAX(0, reserved - ?), updated_at = datetime('now') WHERE sku = ?");
  for (const l of mergeLines(lines)) up.run(l.qty, l.sku);
}

/** Convert a held reservation into a sale. Must run inside tx(). */
export function commitReserved(d: DatabaseSync, lines: Line[]) {
  const up = d.prepare(
    "UPDATE inventory SET on_hand = on_hand - ?, reserved = reserved - ?, updated_at = datetime('now') WHERE sku = ?",
  );
  for (const l of mergeLines(lines)) up.run(l.qty, l.qty, l.sku);
}

/**
 * Take stock for a payment that arrived after its reservation was released.
 * Returns false (and changes nothing) if there is not enough stock.
 */
export function takeUnreserved(d: DatabaseSync, lines: Line[]): boolean {
  if (reserve(d, lines).length) return false;
  commitReserved(d, lines);
  return true;
}
