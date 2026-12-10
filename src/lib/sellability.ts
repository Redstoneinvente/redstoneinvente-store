import { TEST_MODE_PRICE_MINOR, type Variant } from "@/config/catalog";
import { getDesign } from "./catalog";
import { isProduction } from "./env";

export type Sellability = {
  /** Can be put in the cart and bought (stock permitting). */
  sellable: boolean;
  /** Price to charge/display, or null if none may be shown. */
  price: number | null;
  /** True when the price is a test-mode placeholder. */
  testPrice: boolean;
  /** Why it is not sellable in production (for admin / launch check). */
  blockers: string[];
};

/** Production readiness of a variant, independent of stock and environment. */
export function productionBlockers(v: Variant): string[] {
  const b: string[] = [];
  const design = getDesign(v.design);
  if (design?.stage === "concept") b.push("design is a concept (artwork/fit/production not confirmed)");
  if (v.purchase !== "available") b.push('purchase switch is "not-yet"');
  if (!v.fitVerified) b.push("physical fit not verified");
  if (!v.productionApproved) b.push("production not approved");
  if (!v.price) b.push("no price set");
  else if (!v.price.confirmed) b.push("price not confirmed");
  if (v.images.length === 0) b.push("no product images");
  return b;
}

/**
 * Whether a variant may be sold in the current environment (ignoring stock).
 * Production: every blocker must be cleared.
 * Local/staging: anything switched to purchase "available" (and not a concept)
 * can be bought, with a test price if none is confirmed, so checkout can be
 * exercised before final details exist. Fit, production and image flags are
 * not enforced there.
 */
export function sellability(v: Variant): Sellability {
  const blockers = productionBlockers(v);
  if (isProduction()) {
    const ok = blockers.length === 0;
    return {
      sellable: ok,
      price: v.price?.confirmed ? v.price.value : null,
      testPrice: false,
      blockers,
    };
  }
  const concept = getDesign(v.design)?.stage === "concept";
  const on = !concept && v.purchase === "available";
  const price = v.price?.value ?? (on ? TEST_MODE_PRICE_MINOR : null);
  return {
    sellable: on,
    price: concept ? null : price,
    testPrice: !v.price?.confirmed,
    blockers,
  };
}
