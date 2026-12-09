import { shippingZones, type Rate } from "@/config/shipping";
import { store } from "@/config/store";
import { getVariant, variantLabel } from "./catalog";
import { isProduction } from "./env";
import { visible } from "./fact";
import { mergeLines, type Line } from "./inventory";
import { sellability } from "./sellability";

export type QuoteLine = {
  sku: string;
  qty: number;
  unit: number;
  total: number;
  device: string;
  title: string;
  design: string;
  colorway: string;
  testPrice: boolean;
};

export type ShippingOption = {
  id: string;
  label: string;
  amount: number;
  estimate: string | null;
  tracked: boolean;
  test: boolean;
};

export type Problem =
  | { kind: "unknown"; sku: string }
  | { kind: "unavailable"; sku: string }
  | { kind: "stock"; sku: string; available: number }
  | { kind: "qty"; sku: string; max: number };

export type Quote = {
  lines: QuoteLine[];
  problems: Problem[];
  subtotal: number;
  options: ShippingOption[];
  shipping: ShippingOption | null;
  tax: number;
  taxLabel: string | null;
  total: number;
  currency: string;
  /** No shipping zone/rate available for this destination. */
  noShipping: boolean;
};

export function shippingCountries(): string[] {
  return shippingZones
    .filter((z) => z.enabled || !isProduction())
    .filter((z) => z.rates.some((r) => rateUsable(r)))
    .flatMap((z) => z.countries);
}

function rateUsable(r: Rate): boolean {
  if (!isProduction()) return true;
  if (!r.confirmed) return false;
  if (r.type === "flat") return r.amount != null;
  return !!r.bands?.length && r.bands.every((b) => b.amount != null);
}

/** Price for a rate, or null if it cannot be quoted for this cart. */
export function priceRate(r: Rate, subtotal: number, grams: number | null): { amount: number; test: boolean } | null {
  if (!rateUsable(r)) return null;
  if (r.freeOver != null && subtotal >= r.freeOver && r.confirmed) return { amount: 0, test: false };
  if (r.type === "flat") {
    if (r.amount != null && (r.confirmed || !isProduction())) return { amount: r.amount, test: !r.confirmed };
    return isProduction() ? null : { amount: r.testAmount, test: true };
  }
  // weight-based
  if (grams == null) return isProduction() ? null : { amount: r.testAmount, test: true };
  const band = (r.bands ?? []).find((b) => grams <= b.maxGrams);
  if (!band) return null; // heavier than the largest band: contact for a quote
  if (band.amount != null) return { amount: band.amount, test: !r.confirmed };
  return isProduction() ? null : { amount: r.testAmount, test: true };
}

/**
 * Authoritative quote. `stock` returns current available units for a SKU.
 * Used by the cart, the checkout page and (again) when the order is created.
 */
export function buildQuote(
  input: Line[],
  country: string | null,
  rateId: string | null,
  stock: (sku: string) => number,
): Quote {
  const problems: Problem[] = [];
  const lines: QuoteLine[] = [];
  let grams: number | null = 0;

  for (const l of mergeLines(input)) {
    const v = getVariant(l.sku);
    if (!v) {
      problems.push({ kind: "unknown", sku: l.sku });
      continue;
    }
    const s = sellability(v);
    if (!s.sellable || s.price == null) {
      problems.push({ kind: "unavailable", sku: l.sku });
      continue;
    }
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > store.maxQtyPerLine) {
      problems.push({ kind: "qty", sku: l.sku, max: store.maxQtyPerLine });
      continue;
    }
    const a = stock(l.sku);
    if (a < l.qty) problems.push({ kind: "stock", sku: l.sku, available: a });
    const lab = variantLabel(v);
    lines.push({
      sku: v.sku,
      qty: l.qty,
      unit: s.price,
      total: s.price * l.qty,
      device: lab.device,
      title: lab.title,
      design: lab.design,
      colorway: lab.colorway,
      testPrice: s.testPrice,
    });
    grams = grams == null || v.packedWeightGrams == null ? null : grams + v.packedWeightGrams * l.qty;
  }

  const subtotal = lines.reduce((a, l) => a + l.total, 0);
  const options: ShippingOption[] = [];
  let noShipping = false;
  if (country) {
    const zone = shippingZones.find(
      (z) => (z.enabled || !isProduction()) && z.countries.includes(country.toUpperCase()),
    );
    for (const r of zone?.rates ?? []) {
      const p = priceRate(r, subtotal, grams);
      if (!p) continue;
      const est = visible(r.estimate);
      options.push({ id: r.id, label: r.label, amount: p.amount, estimate: est?.value ?? null, tracked: r.tracked, test: p.test });
    }
    noShipping = options.length === 0;
  }
  const shipping = options.find((o) => o.id === rateId) ?? options[0] ?? null;

  let tax = 0;
  let taxLabel: string | null = null;
  const base = subtotal + (shipping?.amount ?? 0);
  if (store.tax.mode === "exclusive" && store.tax.rate > 0) {
    tax = Math.round(base * store.tax.rate);
    taxLabel = `${store.tax.label} (${Math.round(store.tax.rate * 100)}%)`;
  } else if (store.tax.mode === "inclusive" && store.tax.rate > 0) {
    // Included in prices: shown for information, not added.
    tax = Math.round(base - base / (1 + store.tax.rate));
    taxLabel = `Includes ${store.tax.label} (${Math.round(store.tax.rate * 100)}%)`;
  }
  const total = base + (store.tax.mode === "exclusive" ? tax : 0);

  return { lines, problems, subtotal, options, shipping, tax, taxLabel, total, currency: store.currency, noShipping };
}
