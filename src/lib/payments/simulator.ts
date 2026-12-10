import { isProduction } from "@/lib/env";
import { toDecimalString } from "@/lib/money";
import { parseSignedResult } from "./common";
import { signParams } from "./signature";
import type { PaymentProvider } from "./types";

/**
 * DEVELOPMENT FIXTURE. A stand-in for Peach's hosted page so the full order
 * flow (redirect, signed result, webhook, idempotency, stock) can be tested
 * locally. It refuses to run when DEPLOY_ENV is production.
 */
export const SIMULATOR_SECRET = process.env.SIMULATOR_SECRET || "local-simulator-secret-not-for-production";

export const SIM_CODES = {
  approve: { code: "000.100.110", description: "Request successfully processed in 'Merchant in Integrator Test Mode'" },
  decline: { code: "800.100.151", description: "transaction declined (invalid card)" },
  cancel: { code: "100.396.101", description: "Cancelled by user" },
} as const;

export function simulatorResult(
  merchantTxId: string,
  checkoutId: string,
  amountMinor: number,
  currency: string,
  action: keyof typeof SIM_CODES,
): Record<string, string> {
  const p: Record<string, string> = {
    amount: toDecimalString(amountMinor),
    checkoutId,
    currency,
    id: `sim_${checkoutId}`,
    merchantTransactionId: merchantTxId,
    paymentType: "DB",
    "result.code": SIM_CODES[action].code,
    "result.description": SIM_CODES[action].description,
    timestamp: new Date().toISOString(),
  };
  p.signature = signParams(p, SIMULATOR_SECRET);
  return p;
}

export function simulatorProvider(): PaymentProvider {
  if (isProduction()) throw new Error("The payment simulator is disabled in production.");
  return {
    id: "simulator",
    label: "Card (test simulator)",
    async createCheckout(req) {
      const checkoutId = `simco_${req.merchantTxId}`;
      return { redirectUrl: `/dev/pay/${encodeURIComponent(req.merchantTxId)}`, checkoutId };
    },
    async parseResult({ params }) {
      return parseSignedResult(params, SIMULATOR_SECRET);
    },
  };
}
