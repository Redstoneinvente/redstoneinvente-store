import { variants } from "@/config/catalog";
import { installGuide, policies, store } from "@/config/store";
import { shippingZones } from "@/config/shipping";
import { validateCatalog } from "./catalog";
import { deployEnv, isProduction, paymentsMode, paypalMode, siteUrl } from "./env";
import { emailSendingEnabled } from "./email";
import { enabledProviders } from "./payments";
import { peachMissing } from "./payments/peach";
import { PAYPAL_CURRENCIES, paypalMissing } from "./payments/paypal";
import { productionBlockers } from "./sellability";

export type Check = { label: string; ok: boolean; detail?: string; required: boolean };

/**
 * Everything that must be true before production checkout opens.
 * Shown in /admin and by `npm run check:launch`. Required checks gate checkout.
 */
export function launchChecks(): Check[] {
  const checks: Check[] = [];
  const add = (label: string, ok: boolean, detail?: string, required = true) =>
    checks.push({ label, ok, detail, required });

  const catalogErrors = validateCatalog();
  add("Catalog is valid", catalogErrors.length === 0, catalogErrors.join("; "));

  const ready = variants.filter((v) => productionBlockers(v).length === 0);
  add(
    "At least one variant is verified and priced",
    ready.length > 0,
    variants.map((v) => `${v.sku}: ${productionBlockers(v).join(", ") || "ready"}`).join("\n"),
  );

  const card = process.env.PAYMENTS_MODE;
  const pp = process.env.PAYPAL_MODE;
  add(
    "A live payment method is on",
    card === "peach-live" || pp === "live",
    `PAYMENTS_MODE: ${card || "unset"} (needs peach-live) · PAYPAL_MODE: ${pp || "unset"} (needs live)`,
  );
  if (card === "peach-live") {
    const missing = peachMissing(true);
    add("Peach live credentials set", missing.length === 0, missing.length ? `missing: ${missing.join(", ")}` : undefined);
    add(
      "Peach sandbox order verified",
      process.env.PEACH_SANDBOX_VERIFIED === "true",
      "Set PEACH_SANDBOX_VERIFIED=true after completing the sandbox test in docs/HANDOVER.md",
    );
  }
  if (pp === "live") {
    const missing = paypalMissing(true);
    add("PayPal live credentials set", missing.length === 0, missing.length ? `missing: ${missing.join(", ")}` : undefined);
    add("PayPal accepts the store currency", PAYPAL_CURRENCIES.includes(store.currency), store.currency);
    add(
      "PayPal sandbox order verified",
      process.env.PAYPAL_SANDBOX_VERIFIED === "true",
      "Set PAYPAL_SANDBOX_VERIFIED=true after completing the PayPal sandbox test in docs/HANDOVER.md",
    );
  }

  add("SITE_URL is https", siteUrl().startsWith("https://"), siteUrl());
  add("CONTACT_EMAIL set", !!store.contactEmail());
  add("ADMIN_PASSWORD set (12+ chars)", (process.env.ADMIN_PASSWORD || "").length >= 12);

  for (const [id, p] of Object.entries(policies))
    add(`${p.title} policy confirmed`, p.body.confirmed, `src/config/store.ts → policies.${id}`);

  const usable = shippingZones.filter((z) => z.enabled && z.rates.some((r) => r.confirmed));
  add(
    "At least one enabled shipping zone with a confirmed rate",
    usable.length > 0,
    shippingZones.map((z) => `${z.name}: ${z.enabled ? "enabled" : "disabled"}, ${z.rates.filter((r) => r.confirmed).length}/${z.rates.length} rates confirmed`).join("; "),
  );

  add("Order emails can be sent", emailSendingEnabled(), "EMAIL_SENDING_ENABLED, RESEND_API_KEY, EMAIL_FROM", false);
  add("Installation guide confirmed", installGuide.confirmed, "src/config/store.ts → installGuide", false);
  add("DATABASE_PATH on a persistent disk", !!process.env.DATABASE_PATH, process.env.DATABASE_PATH || "default ./data/store.db", false);

  return checks;
}

/** Whether customers can start checkout right now. */
export function checkoutOpen(): { open: boolean; reason: string | null } {
  if (enabledProviders().length === 0)
    return {
      open: false,
      reason: isProduction()
        ? "Checkout opens soon."
        : `Payments disabled (PAYMENTS_MODE=${paymentsMode()}, PAYPAL_MODE=${paypalMode()}, DEPLOY_ENV=${deployEnv()}).`,
    };
  if (!isProduction()) return { open: true, reason: null };
  const failing = launchChecks().filter((c) => c.required && !c.ok);
  return failing.length ? { open: false, reason: "Checkout opens soon." } : { open: true, reason: null };
}
