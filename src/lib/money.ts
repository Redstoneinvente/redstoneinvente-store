import { store } from "@/config/store";

/**
 * Format minor units for display: USD 1499 -> "$14.99", MUR 125000 -> "MUR 1,250".
 * Dollars use the symbol; other currencies lead with their code.
 */
export function formatMoney(minor: number, currency: string = store.currency): string {
  const major = minor / 100;
  const hasCents = minor % 100 !== 0;
  const n = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: hasCents || currency === "USD" ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(major);
  return currency === "USD" ? `$${n}` : `${currency} ${n}`;
}

/** Peach and most gateways take a decimal string with a period separator. */
export const toDecimalString = (minor: number) => (minor / 100).toFixed(2);
