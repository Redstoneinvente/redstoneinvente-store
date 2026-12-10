import { type Fact, draft } from "@/lib/fact";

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
  estimate: Fact;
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

export const shippingZones: Zone[] = [
  {
    id: "mu",
    name: "Mauritius",
    countries: ["MU"],
    enabled: true,
    rates: [
      {
        id: "mu-standard",
        label: "Tracked delivery",
        carrier: null,
        type: "flat",
        amount: null,
        testAmount: 500,
        estimate: draft("2–5 working days"),
        tracked: true, // Every order ships tracked (owner, Dec 2026).
        confirmed: false,
      },
    ],
  },
  {
    id: "intl",
    name: "International",
    // Add or remove destination countries as you confirm rates.
    countries: ["RE", "FR", "GB", "DE", "NL", "BE", "IT", "ES", "US", "CA", "AU", "IN", "ZA", "JP", "SG", "AE"],
    enabled: false,
    rates: [
      {
        id: "intl-tracked",
        label: "International tracked",
        carrier: null,
        type: "weight",
        bands: [
          { maxGrams: 100, amount: null },
          { maxGrams: 250, amount: null },
          { maxGrams: 500, amount: null },
        ],
        testAmount: 1500,
        estimate: draft("7–20 working days"),
        tracked: true,
        confirmed: false,
      },
    ],
  },
];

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
