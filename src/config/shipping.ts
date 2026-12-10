import { type Fact, draft } from "../lib/fact.ts";
import { type AirZone, type EmsZone, destinationZones, mpAirRegistered, mpEms, mpInlandRegistered, toUsdMinor } from "./carriers.ts";

/**
 * SHIPPING
 * ========
 * Zones map destination countries (ISO 3166-1 alpha-2) to rates.
 * Amounts are minor units of the store currency (cents).
 *
 * Rate types:
 *  - "flat":   one charge per order.
 *  - "weight": charge by total packed weight. Requires a measured
 *              `packedWeightGrams` on every variant in the cart
 *              (src/config/catalog.ts); otherwise the rate is not offered.
 *
 * A rate is only offered in production when `confirmed: true` and `amount`
 * (or every band amount) is set. In local/staging, `testAmount` is used when
 * the real amount is missing so the checkout can be exercised.
 *
 * Serverless store (PayPal payment links): PayPal adds shipping for the
 * buyer's address from the rates set in the PayPal Business account
 * (Settings → Shipping). Keep those rates and this file in step: the site
 * uses this file only to show what to expect before the buyer goes to PayPal.
 * Every order ships tracked; each zone can use a different courier.
 *
 * Planning estimates (100–150 g per 50 bare skins; ~400–500 g per 50 carded
 * and sleeved skins in one parcel) are documented in docs/HANDOVER.md and are
 * deliberately NOT used here.
 */

export type WeightBand = { maxGrams: number; amount: number | null };

export type Rate = {
  id: string;
  label: string;
  /** Courier for this destination, e.g. "Mauritius Post". Null until confirmed. */
  carrier: string | null;
  type: "flat" | "weight";
  amount?: number | null;
  bands?: WeightBand[];
  /** Fallback for local/staging testing only. */
  testAmount: number;
  /** Delivery time, or null when the courier hasn't given one. */
  estimate: Fact | null;
  tracked: boolean;
  confirmed: boolean;
  /** Orders with subtotal >= this ship free on this rate. null = never. */
  freeOver?: number | null;
};

export type Zone = {
  id: string;
  name: string;
  countries: string[];
  enabled: boolean;
  rates: Rate[];
};

/** Country names for the checkout selector. Extend as you add destinations. */
export const countryNames: Record<string, string> = {
  MU: "Mauritius",
  RE: "Réunion",
  FR: "France",
  GB: "United Kingdom",
  DE: "Germany",
  NL: "Netherlands",
  BE: "Belgium",
  IT: "Italy",
  ES: "Spain",
  US: "United States",
  CA: "Canada",
  AU: "Australia",
  IN: "India",
  ZA: "South Africa",
  JP: "Japan",
  SG: "Singapore",
  AE: "United Arab Emirates",
};

const MU_BANDS = [20, 50, 100, 250];
const EMS_BANDS = [500, 1000];
const band = (grams: number[], rs: (g: number) => number): WeightBand[] =>
  grams.map((g) => ({ maxGrams: g, amount: toUsdMinor(rs(g)) }));

/** International zones: countries grouped by their Mauritius Post airmail and EMS zones. */
function intlZones(): Zone[] {
  const groups = new Map<string, { air: AirZone; ems: EmsZone; countries: string[] }>();
  for (const [code, z] of Object.entries(destinationZones)) {
    const key = `${z.air}-${z.ems}`;
    if (!groups.has(key)) groups.set(key, { ...z, countries: [] });
    groups.get(key)!.countries.push(code);
  }
  return [...groups.entries()].map(([key, g]) => ({
    id: `intl-${key}`,
    name: g.countries.map((c) => countryNames[c] ?? c).join(", "),
    countries: g.countries,
    enabled: true,
    rates: [
      {
        id: `intl-${key}-registered`,
        label: "Registered airmail, tracked",
        carrier: "Mauritius Post",
        type: "weight",
        bands: band(MU_BANDS, (gr) => mpAirRegistered(g.air, gr)),
        testAmount: 1500,
        estimate: draft("7–20 working days"),
        tracked: true,
        confirmed: false,
      },
      {
        id: `intl-${key}-ems`,
        label: "EMS express, tracked",
        carrier: "Mauritius Post EMS",
        type: "weight",
        bands: band(EMS_BANDS, (gr) => mpEms(g.ems, gr)),
        testAmount: 2500,
        estimate: null,
        tracked: true,
        confirmed: false,
      },
    ],
  }));
}

/**
 * Rates come from the published Mauritius Post tariffs in carriers.ts,
 * converted to USD and rounded up to the next 50 cents. They stay
 * unconfirmed (not charged in production) until a packed order has been
 * weighed and the owner confirms them; then set `confirmed: true` and enter
 * the same amounts in the PayPal account's shipping settings.
 */
export const shippingZones: Zone[] = [
  {
    id: "mu",
    name: "Mauritius",
    countries: ["MU"],
    enabled: true,
    rates: [
      {
        id: "mu-standard",
        label: "Registered mail, tracked",
        carrier: "Mauritius Post",
        type: "weight",
        bands: band(MU_BANDS, mpInlandRegistered),
        testAmount: 500,
        estimate: draft("2–5 working days"),
        tracked: true, // Every order ships tracked (owner, Dec 2026).
        confirmed: false,
      },
    ],
  },
  ...intlZones(),
];

