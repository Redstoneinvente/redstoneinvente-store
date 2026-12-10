/**
 * COURIER TARIFFS (published prices, in Mauritian rupees)
 * =======================================================
 * Used to build the shipping rates in shipping.ts. Update when the couriers
 * publish new prices, then re-check the rates in the PayPal account.
 *
 * Sources (read Dec 2026):
 *  - Mauritius Post postal charges, effective 10 November 2026
 *    https://www.mauritiuspost.mu/app/uploads/2026/11/Tariff_2026_Nov.pdf
 *    (letter rates unchanged from the 8 April 2026 tariff)
 *  - Mauritius Post EMS postage rates (counter tariff, 2025; the latest published)
 *    https://www.mauritiuspost.mu/app/uploads/2025/03/EMS-tariff-Counter-2025.pdf
 *  - DHL Express, FedEx and Aramex publish no price list for shipments sent
 *    from Mauritius; their prices come from a quote or a business account.
 *    Add them here once quoted.
 *
 * "Tracked" with Mauritius Post means registered mail: it gets a tracking
 * number. EMS is tracked door to door.
 */

/** Rupees per US dollar used to convert. Nov 2026 market rate was about 47. Check before confirming rates. */
export const MUR_PER_USD = 47;

/** Inland registered letter: Rs 20 for the first 20 g, Rs 2 per extra 10 g, plus Rs 35 registration. */
export const mpInlandRegistered = (grams: number) => 20 + 2 * Math.ceil(Math.max(0, grams - 20) / 10) + 35;

/**
 * International registered airmail letter (1st class): first 5 g, each extra
 * 10 g, plus Rs 100 registration. Zones from the Mauritius Post tariff:
 *  1 Comores, Réunion, Madagascar, Seychelles
 *  2 Africa, Bangladesh, Europe, Far East, India, Middle East, Pakistan, Sri Lanka, South East Asia
 *  3 Australia, Canada, New Zealand, North/Central/South America, Pacific Islands
 */
const AIR = { 1: [27, 20], 2: [28, 21], 3: [32, 22] } as const;
export type AirZone = keyof typeof AIR;
export const mpAirRegistered = (zone: AirZone, grams: number) =>
  AIR[zone][0] + AIR[zone][1] * Math.ceil(Math.max(0, grams - 5) / 10) + 100;

/** EMS: first ½ kg, each extra ½ kg. Zones per the EMS tariff's country lists. */
const EMS = { 1: [800, 350], 2: [1000, 450], 3: [1100, 500], 4: [1200, 550] } as const;
export type EmsZone = keyof typeof EMS;
export const mpEms = (zone: EmsZone, grams: number) => EMS[zone][0] + EMS[zone][1] * Math.ceil(Math.max(0, grams - 500) / 500);

/** Our destination countries with their Mauritius Post airmail and EMS zones. */
export const destinationZones: Record<string, { air: AirZone; ems: EmsZone }> = {
  RE: { air: 1, ems: 1 },
  FR: { air: 2, ems: 2 },
  GB: { air: 2, ems: 2 },
  DE: { air: 2, ems: 2 },
  BE: { air: 2, ems: 2 },
  IT: { air: 2, ems: 2 },
  IN: { air: 2, ems: 2 },
  ZA: { air: 2, ems: 2 },
  SG: { air: 2, ems: 2 },
  NL: { air: 2, ems: 3 },
  ES: { air: 2, ems: 3 },
  JP: { air: 2, ems: 3 },
  AE: { air: 2, ems: 3 },
  US: { air: 3, ems: 3 },
  CA: { air: 3, ems: 3 },
  AU: { air: 3, ems: 2 },
};

/** Rupees to US cents, rounded up to the next 50 cents. */
export const toUsdMinor = (rs: number) => Math.ceil((rs / MUR_PER_USD) * 2) * 50;
