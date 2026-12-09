import { store } from "@/config/store";

/** Format MUR minor units for display, e.g. 125000 -> "MUR 1,250". */
export function formatMoney(minor: number, currency: string = store.currency): string {
  const major = minor / 100;
  const hasCents = minor % 100 !== 0;
  const n = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(major);
  return `${currency} ${n}`;
}

/** Peach and most gateways take a decimal string with a period separator. */
export const toDecimalString = (minor: number) => (minor / 100).toFixed(2);
