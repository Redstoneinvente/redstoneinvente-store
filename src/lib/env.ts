/**
 * Deployment environment and payment mode.
 *
 * DEPLOY_ENV defaults to "production" so that a misconfigured server is strict,
 * never permissive: test prices, draft copy, simulator payments and dev fixtures
 * only ever appear when DEPLOY_ENV is explicitly "local" or "staging".
 */
export type DeployEnv = "local" | "staging" | "production";
export type PaymentsMode = "disabled" | "simulator" | "peach-sandbox" | "peach-live";

export function deployEnv(): DeployEnv {
  const v = process.env.DEPLOY_ENV;
  return v === "local" || v === "staging" ? v : "production";
}

export const isProduction = () => deployEnv() === "production";

/** True when draft facts, test prices and fixtures may be shown. */
export const isTestEnv = () => !isProduction();

export function paymentsMode(): PaymentsMode {
  const v = process.env.PAYMENTS_MODE;
  const mode: PaymentsMode =
    v === "simulator" || v === "peach-sandbox" || v === "peach-live" ? v : "disabled";
  // Production can only take real payments or none at all.
  if (isProduction() && mode !== "peach-live") return "disabled";
  // Live payments are never used outside production.
  if (!isProduction() && mode === "peach-live") return "disabled";
  return mode;
}

export type PaypalMode = "disabled" | "sandbox" | "live";

/** PayPal Checkout, offered alongside the card provider. Same rules: live only in production. */
export function paypalMode(): PaypalMode {
  const v = process.env.PAYPAL_MODE;
  const mode: PaypalMode = v === "sandbox" || v === "live" ? v : "disabled";
  if (isProduction() && mode !== "live") return "disabled";
  if (!isProduction() && mode === "live") return "disabled";
  return mode;
}

export function siteUrl(): string {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}
