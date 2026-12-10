import { toDecimalString } from "@/lib/money";
import type { Outcome } from "./signature";
import type { CheckoutRequest, ParsedResult, PaymentProvider, ResultInput } from "./types";

/**
 * PayPal Checkout (Orders v2), redirect flow; no PayPal script on our pages.
 * Docs: developer.paypal.com/docs/api/orders/v2
 *   1. POST /v1/oauth2/token (client credentials) -> access token
 *   2. POST /v2/checkout/orders, intent CAPTURE -> "payer-action" link; the shopper
 *      approves on PayPal and comes back to our return URL with ?token=<order id>
 *   3. POST /v2/checkout/orders/{id}/capture -> capture status (COMPLETED = paid)
 *   4. Webhooks (PAYMENT.CAPTURE.*, CHECKOUT.ORDER.APPROVED) are verified with
 *      /v1/notifications/verify-webhook-signature and catch payments whose
 *      shopper never came back.
 * Results are read from PayPal's API with our credentials, never trusted from
 * the query string. Each attempt's merchantTxId travels as custom_id.
 *
 * NOT YET EXERCISED AGAINST PAYPAL: no sandbox credentials were available when
 * this was built. Run a sandbox order before enabling live mode (HANDOVER.md).
 */

const HOSTS = { sandbox: "https://api-m.sandbox.paypal.com", live: "https://api-m.paypal.com" } as const;

/** Currencies PayPal accepts (MUR is not one of them). */
export const PAYPAL_CURRENCIES = ["AUD", "BRL", "CAD", "CNY", "CZK", "DKK", "EUR", "HKD", "HUF", "ILS", "JPY", "MYR", "MXN", "TWD", "NZD", "NOK", "PHP", "PLN", "GBP", "SGD", "SEK", "CHF", "THB", "USD"];

export function paypalConfig(live: boolean) {
  return {
    apiUrl: process.env.PAYPAL_API_URL || HOSTS[live ? "live" : "sandbox"],
    clientId: process.env.PAYPAL_CLIENT_ID || "",
    clientSecret: process.env.PAYPAL_CLIENT_SECRET || "",
    webhookId: process.env.PAYPAL_WEBHOOK_ID || "",
    brandName: process.env.PAYPAL_BRAND_NAME || "Redstoneinvente",
  };
}

export function paypalMissing(live: boolean): string[] {
  const c = paypalConfig(live);
  return (
    [
      ["PAYPAL_CLIENT_ID", c.clientId],
      ["PAYPAL_CLIENT_SECRET", c.clientSecret],
      ["PAYPAL_WEBHOOK_ID", c.webhookId],
    ] as const
  )
    .filter(([, v]) => !v)
    .map(([k]) => k);
}

let cached: { token: string; expires: number; key: string } | null = null;
/** Test hook: forget the cached access token. */
export const resetPaypalToken = () => (cached = null);

async function accessToken(c: ReturnType<typeof paypalConfig>): Promise<string> {
  const key = `${c.apiUrl}|${c.clientId}`;
  if (cached && cached.key === key && cached.expires > Date.now() + 60_000) return cached.token;
  const res = await fetch(`${c.apiUrl}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${c.clientId}:${c.clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`PayPal auth failed: HTTP ${res.status}`);
  const j = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new Error("PayPal auth: no access_token in response");
  cached = { token: j.access_token, expires: Date.now() + (j.expires_in ?? 300) * 1000, key };
  return j.access_token;
}

async function api(c: ReturnType<typeof paypalConfig>, path: string, init: { method: string; body?: unknown; requestId?: string }) {
  const token = await accessToken(c);
  const res = await fetch(`${c.apiUrl}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.requestId ? { "PayPal-Request-Id": init.requestId } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, ok: res.ok, json: json as Record<string, unknown> | null, text };
}

type Money = { currency_code?: string; value?: string };
type Capture = { id?: string; status?: string; amount?: Money; custom_id?: string; status_details?: { reason?: string } };
type Order = {
  id?: string;
  status?: string;
  purchase_units?: { custom_id?: string; amount?: Money; payments?: { captures?: Capture[] } }[];
};

const minor = (m?: Money) => {
  const n = m?.value != null ? Math.round(Number(m.value) * 100) : NaN;
  return Number.isFinite(n) ? n : null;
};

const CAPTURE_OUTCOME: Record<string, Outcome> = {
  COMPLETED: "paid",
  PENDING: "pending",
  DECLINED: "failed",
  FAILED: "failed",
  REFUNDED: "review",
  PARTIALLY_REFUNDED: "review",
};

function fromCapture(cap: Capture, merchantTxId: string | undefined): ParsedResult | null {
  if (!cap.id || !cap.status || !merchantTxId) return null;
  return {
    // Same capture + status from the return and the webhook collapse into one event.
    eventKey: `${cap.id}:${cap.status}`,
    merchantTxId,
    checkoutId: null,
    outcome: CAPTURE_OUTCOME[cap.status] ?? "pending",
    code: cap.status,
    description: cap.status_details?.reason ?? `PayPal capture ${cap.status.toLowerCase()}`,
    amountMinor: minor(cap.amount),
    currency: cap.amount?.currency_code ?? null,
  };
}

function fromOrder(o: Order): ParsedResult | null {
  const pu = o.purchase_units?.[0];
  const cap = pu?.payments?.captures?.[0];
  if (cap) return fromCapture(cap, cap.custom_id ?? pu?.custom_id);
  return null;
}

export function paypalProvider(live: boolean): PaymentProvider {
  const c = paypalConfig(live);

  /** Capture an approved order (or read it back if it was already captured). */
  async function capture(orderId: string): Promise<ParsedResult | null> {
    if (!/^[A-Z0-9]{5,40}$/i.test(orderId)) return null;
    const r = await api(c, `/v2/checkout/orders/${orderId}/capture`, { method: "POST", body: {}, requestId: `cap-${orderId}` });
    if (r.ok && r.json) return fromOrder(r.json as Order);
    const issue = JSON.stringify(r.json ?? "").match(/"issue":"([A-Z_]+)"/)?.[1];
    if (issue === "ORDER_ALREADY_CAPTURED" || r.status === 422 || r.status === 409) {
      const g = await api(c, `/v2/checkout/orders/${orderId}`, { method: "GET" });
      if (g.ok && g.json) {
        const parsed = fromOrder(g.json as Order);
        if (parsed) return parsed;
        // Not captured (e.g. INSTRUMENT_DECLINED): record a failed attempt.
        const pu = (g.json as Order).purchase_units?.[0];
        if (pu?.custom_id && issue)
          return {
            eventKey: `${orderId}:${issue}`,
            merchantTxId: pu.custom_id,
            checkoutId: orderId,
            outcome: "failed",
            code: issue,
            description: "PayPal could not complete the payment",
            amountMinor: minor(pu.amount),
            currency: pu.amount?.currency_code ?? null,
          };
      }
    }
    console.warn(`[paypal] capture ${orderId} failed: HTTP ${r.status} ${r.text.slice(0, 300)}`);
    return null;
  }

  /** Shopper cancelled on PayPal: read the order back, and only call it cancelled if nothing was captured. */
  async function cancelled(orderId: string): Promise<ParsedResult | null> {
    if (!/^[A-Z0-9]{5,40}$/i.test(orderId)) return null;
    const g = await api(c, `/v2/checkout/orders/${orderId}`, { method: "GET" });
    if (!g.ok || !g.json) return null;
    const o = g.json as Order;
    const done = fromOrder(o);
    if (done) return done;
    const pu = o.purchase_units?.[0];
    if (!pu?.custom_id) return null;
    return {
      eventKey: `${orderId}:CANCELLED`,
      merchantTxId: pu.custom_id,
      checkoutId: orderId,
      outcome: "cancelled",
      code: "CANCELLED",
      description: "Cancelled on PayPal",
      amountMinor: minor(pu.amount),
      currency: pu.amount?.currency_code ?? null,
    };
  }

  async function verifyWebhook(input: ResultInput): Promise<boolean> {
    if (!c.webhookId || !input.json) return false;
    const h = (n: string) => input.headers.get(n) ?? "";
    const r = await api(c, "/v1/notifications/verify-webhook-signature", {
      method: "POST",
      body: {
        auth_algo: h("paypal-auth-algo"),
        cert_url: h("paypal-cert-url"),
        transmission_id: h("paypal-transmission-id"),
        transmission_sig: h("paypal-transmission-sig"),
        transmission_time: h("paypal-transmission-time"),
        webhook_id: c.webhookId,
        webhook_event: input.json,
      },
    });
    return r.ok && (r.json as { verification_status?: string } | null)?.verification_status === "SUCCESS";
  }

  return {
    id: "paypal",
    label: "PayPal",
    async createCheckout(req: CheckoutRequest) {
      const missing = paypalMissing(live);
      if (missing.length) throw new Error(`PayPal is not configured: ${missing.join(", ")}`);
      if (!PAYPAL_CURRENCIES.includes(req.currency)) throw new Error(`PayPal does not accept ${req.currency}`);
      const r = await api(c, "/v2/checkout/orders", {
        method: "POST",
        requestId: req.merchantTxId,
        body: {
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: req.orderRef,
              custom_id: req.merchantTxId,
              invoice_id: req.merchantTxId,
              description: `Redstoneinvente order ${req.orderRef}`,
              amount: { currency_code: req.currency, value: toDecimalString(req.amountMinor) },
            },
          ],
          payment_source: {
            paypal: {
              experience_context: {
                brand_name: c.brandName,
                // We collect and ship to the address entered at checkout.
                shipping_preference: "NO_SHIPPING",
                user_action: "PAY_NOW",
                return_url: req.resultUrl,
                // PayPal appends ?token=<order id>; we confirm with PayPal that it isn't paid.
                cancel_url: `${req.resultUrl}?cancel=1`,
              },
            },
          },
        },
      });
      if (!r.ok || !r.json) throw new Error(`PayPal order failed: HTTP ${r.status} ${r.text.slice(0, 300)}`);
      const o = r.json as { id?: string; links?: { rel?: string; href?: string }[] };
      const approve = o.links?.find((l) => l.rel === "payer-action" || l.rel === "approve")?.href;
      if (!o.id || !approve) throw new Error("PayPal order: no approval link in response");
      return { redirectUrl: approve, checkoutId: o.id };
    },
    async parseResult(input) {
      if (input.kind === "return") {
        const orderId = input.params.token;
        if (!orderId) return null;
        return input.params.cancel ? cancelled(orderId) : capture(orderId);
      }
      if (!(await verifyWebhook(input))) return null;
      const ev = input.json as { event_type?: string; resource?: Capture & Order & { supplementary_data?: unknown } };
      const res = ev.resource ?? {};
      switch (ev.event_type) {
        case "CHECKOUT.ORDER.APPROVED":
          // The shopper approved but may never have come back: capture now.
          return res.id ? capture(res.id) : null;
        case "PAYMENT.CAPTURE.COMPLETED":
        case "PAYMENT.CAPTURE.PENDING":
        case "PAYMENT.CAPTURE.DECLINED":
        case "PAYMENT.CAPTURE.DENIED":
        case "PAYMENT.CAPTURE.REFUNDED":
          return fromCapture({ ...res, status: ev.event_type === "PAYMENT.CAPTURE.DENIED" ? "DECLINED" : res.status }, res.custom_id);
        default:
          return "ignore";
      }
    },
  };
}
