import crypto from "node:crypto";
import { toDecimalString } from "@/lib/money";
import { siteUrl } from "@/lib/env";
import { parseSignedResult } from "./common";
import type { PaymentProvider } from "./types";

/**
 * Peach Payments Hosted Checkout V2.
 * Docs: developer.peachpayments.com/docs/v2-checkout-hosted
 *   1. POST {auth}/api/oauth/token  { clientId, clientSecret, merchantId } -> access_token
 *   2. POST {checkout}/v2/checkout  (Bearer token) -> { checkoutId, redirectUrl }
 *   3. Shopper pays on Peach; Peach POSTs a signed result to shopperResultUrl and
 *      a signed webhook to the notification URL (enable webhook signing in the
 *      Peach dashboard). Both carry checkoutId and merchantTransactionId.
 *
 * NOT YET EXERCISED AGAINST PEACH: no sandbox credentials were available when
 * this was built. Run a sandbox order before enabling live mode (HANDOVER.md).
 */

type Env = { auth: string; checkout: string };
const HOSTS: Record<"sandbox" | "live", Env> = {
  sandbox: { auth: "https://sandbox-dashboard.peachpayments.com", checkout: "https://testsecure.peachpayments.com" },
  live: { auth: "https://dashboard.peachpayments.com", checkout: "https://secure.peachpayments.com" },
};

export function peachConfig(live: boolean) {
  const base = HOSTS[live ? "live" : "sandbox"];
  return {
    authUrl: process.env.PEACH_AUTH_URL || base.auth,
    checkoutUrl: process.env.PEACH_CHECKOUT_URL || base.checkout,
    entityId: process.env.PEACH_ENTITY_ID || "",
    secretToken: process.env.PEACH_SECRET_TOKEN || "",
    clientId: process.env.PEACH_CLIENT_ID || "",
    clientSecret: process.env.PEACH_CLIENT_SECRET || "",
    merchantId: process.env.PEACH_MERCHANT_ID || "",
    /** Secret used to verify webhooks, if different from the secret token. */
    webhookSecret: process.env.PEACH_WEBHOOK_SECRET || process.env.PEACH_SECRET_TOKEN || "",
  };
}

export function peachMissing(live: boolean): string[] {
  const c = peachConfig(live);
  return (
    [
      ["PEACH_ENTITY_ID", c.entityId],
      ["PEACH_SECRET_TOKEN", c.secretToken],
      ["PEACH_CLIENT_ID", c.clientId],
      ["PEACH_CLIENT_SECRET", c.clientSecret],
      ["PEACH_MERCHANT_ID", c.merchantId],
    ] as const
  )
    .filter(([, v]) => !v)
    .map(([k]) => k);
}

let cached: { token: string; expires: number; key: string } | null = null;

async function accessToken(c: ReturnType<typeof peachConfig>): Promise<string> {
  const key = `${c.authUrl}|${c.clientId}`;
  if (cached && cached.key === key && cached.expires > Date.now() + 30_000) return cached.token;
  const res = await fetch(`${c.authUrl}/api/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: c.clientId, clientSecret: c.clientSecret, merchantId: c.merchantId }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Peach auth failed: HTTP ${res.status}`);
  const j = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new Error("Peach auth: no access_token in response");
  cached = { token: j.access_token, expires: Date.now() + (j.expires_in ?? 600) * 1000, key };
  return j.access_token;
}

export function peachProvider(live: boolean): PaymentProvider {
  const c = peachConfig(live);
  return {
    id: "peach",
    label: "Card",
    async createCheckout(req) {
      const missing = peachMissing(live);
      if (missing.length) throw new Error(`Peach is not configured: ${missing.join(", ")}`);
      const token = await accessToken(c);
      const res = await fetch(`${c.checkoutUrl}/v2/checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          // Peach checks the requesting domain against the allowlist in its dashboard.
          Origin: siteUrl(),
          Referer: `${siteUrl()}/`,
        },
        body: JSON.stringify({
          authentication: { entityId: c.entityId },
          amount: Number(toDecimalString(req.amountMinor)),
          currency: req.currency,
          merchantTransactionId: req.merchantTxId,
          nonce: crypto.randomUUID(),
          shopperResultUrl: req.resultUrl,
          notificationUrl: req.notificationUrl,
          cancelUrl: req.cancelUrl,
          paymentType: "DB",
        }),
        cache: "no-store",
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`Peach checkout failed: HTTP ${res.status} ${text.slice(0, 300)}`);
      const j = JSON.parse(text) as { checkoutId?: string; redirectUrl?: string };
      if (!j.redirectUrl) throw new Error("Peach checkout: no redirectUrl in response");
      return { redirectUrl: j.redirectUrl, checkoutId: j.checkoutId ?? null };
    },
    async parseResult({ params }) {
      // Result POSTs to shopperResultUrl are signed with the secret token;
      // webhooks with the dashboard webhook secret. Accept either.
      return parseSignedResult(params, c.secretToken) ?? parseSignedResult(params, c.webhookSecret);
    },
  };
}
