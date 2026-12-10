import { describe, expect, it } from "vitest";

// Simulate a production server with an attempted unsafe configuration.
delete process.env.DEPLOY_ENV;
process.env.PAYMENTS_MODE = "simulator";
process.env.DATABASE_PATH = ":memory:";

const { paymentsMode, paypalMode, isProduction } = await import("@/lib/env");
const { enabledProviders } = await import("@/lib/payments");
const { sellability } = await import("@/lib/sellability");
const { IN_STOCK_MODELS } = await import("@/config/catalog");
const { visible, draft, confirmed } = await import("@/lib/fact");
const { buildQuote, shippingCountries } = await import("@/lib/quote");
const { checkoutOpen, launchChecks } = await import("@/lib/launch");
const { variants } = await import("@/config/catalog");
const { simulatorProvider } = await import("@/lib/payments/simulator");

describe("production guards", () => {
  it("defaults to production and refuses the simulator", () => {
    expect(isProduction()).toBe(true);
    expect(paymentsMode()).toBe("disabled");
    expect(() => simulatorProvider()).toThrow();
  });
  it("refuses PayPal sandbox in production, and lists PayPal launch checks when live is asked for", () => {
    process.env.PAYPAL_MODE = "sandbox";
    expect(paypalMode()).toBe("disabled");
    expect(enabledProviders()).toHaveLength(0);
    process.env.PAYPAL_MODE = "live";
    expect(paypalMode()).toBe("live");
    const labels = launchChecks().map((c) => c.label);
    expect(labels).toContain("PayPal live credentials set");
    expect(labels).toContain("PayPal sandbox order verified");
    // Live PayPal without credentials or verification keeps checkout closed.
    expect(checkoutOpen().open).toBe(false);
    delete process.env.PAYPAL_MODE;
  });
  it("hides draft facts", () => {
    expect(visible(draft("x"))).toBeNull();
    expect(visible(confirmed("x"))).toEqual({ value: "x", isDraft: false });
  });
  it("sells nothing until every variant check is cleared", () => {
    for (const v of variants) {
      const s = sellability(v);
      const cleared =
        v.purchase === "available" && v.fitVerified && v.productionApproved && !!v.price?.confirmed && v.images.length > 0;
      expect(s.sellable).toBe(cleared);
      expect(s.price).toBe(v.price?.confirmed ? v.price.value : null);
      if (s.sellable) expect(IN_STOCK_MODELS).toContain(v.device);
    }
    // Prototype (non-glow) has no confirmed price yet. 1 V and 1 VII Glow are switched on
    // but have no artwork or images yet, so production still refuses them.
    expect(variants.filter((v) => v.design === "prototype" && v.colorway !== "glow").some((v) => sellability(v).sellable)).toBe(false);
    expect(sellability(variants.find((v) => v.sku === "RI-X1V-PRT-GLW")!).sellable).toBe(false);
    expect(sellability(variants.find((v) => v.sku === "RI-X1VI-PRT-GLW")!)).toMatchObject({ sellable: true, price: 1499 });
    const ready = {
      ...variants[0],
      purchase: "available" as const,
      fitVerified: true,
      productionApproved: true,
      price: confirmed(125000),
      images: [{ src: "/x.jpg", alt: "x", kind: "photo" as const, width: 1, height: 1 }],
    };
    expect(sellability(ready)).toMatchObject({ sellable: true, price: 125000, testPrice: false });
  });
  it("offers no unconfirmed shipping rates", () => {
    expect(shippingCountries()).toEqual([]);
    expect(buildQuote([], "MU", null, () => 0).noShipping).toBe(true);
  });
  it("keeps checkout closed while launch checks fail", () => {
    expect(checkoutOpen().open).toBe(false);
    expect(launchChecks().filter((c) => c.required && !c.ok).length).toBeGreaterThan(0);
  });
});
