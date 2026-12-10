import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

process.env.DEPLOY_ENV = "local";
process.env.PAYMENTS_MODE = "simulator";
process.env.PAYPAL_MODE = "sandbox";
process.env.PAYPAL_CLIENT_ID = "test-client";
process.env.PAYPAL_CLIENT_SECRET = "test-secret";
process.env.PAYPAL_WEBHOOK_ID = "WH-TEST";
process.env.PAYPAL_API_URL = "https://paypal.test";
process.env.DATABASE_PATH = ":memory:";

const { closeDb } = await import("@/lib/db");
const { setOnHand, stockLevels } = await import("@/lib/inventory");
const { placeOrder, applyPaymentResult, getOrder, orderLinkForCheckout } = await import("@/lib/orders");
const { paypalProvider, resetPaypalToken } = await import("@/lib/payments/paypal");
const { enabledProviders, paymentMethods } = await import("@/lib/payments");

type Call = { url: string; method: string; body: unknown; headers: Record<string, string> };
let calls: Call[] = [];
let routes: Record<string, (c: Call) => { status: number; json: unknown }> = {};

function mockFetch() {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.replace("https://paypal.test", "");
    const c: Call = {
      url: path,
      method: init.method ?? "GET",
      body: typeof init.body === "string" && init.body.startsWith("{") ? JSON.parse(init.body) : init.body,
      headers: init.headers as Record<string, string>,
    };
    calls.push(c);
    if (path === "/v1/oauth2/token") return new Response(JSON.stringify({ access_token: "AT", expires_in: 3600 }), { status: 200 });
    const key = `${c.method} ${path}`;
    const h = routes[key];
    if (!h) return new Response(JSON.stringify({ name: "NOT_FOUND" }), { status: 404 });
    const r = h(c);
    return new Response(JSON.stringify(r.json), { status: r.status });
  });
}

const customer = {
  email: "pp@example.com",
  name: "PayPal Buyer",
  phone: "+230 5000 0000",
  address: { line1: "1 Test Street", city: "Port Louis", country: "MU" },
};
const SKU = "RI-X1VI-PRT-DRK";

const captured = (orderId: string, custom: string, value = "18.99", status = "COMPLETED") => ({
  id: orderId,
  status: "COMPLETED",
  purchase_units: [{ custom_id: custom, payments: { captures: [{ id: `CAP${orderId}`, status, custom_id: custom, amount: { currency_code: "USD", value } }] } }],
});

beforeEach(() => {
  closeDb();
  calls = [];
  routes = {};
  resetPaypalToken();
  mockFetch();
  setOnHand(SKU, 5);
});
afterEach(() => vi.unstubAllGlobals());

describe("PayPal Checkout", () => {
  it("is offered next to the card method in test environments", () => {
    expect(enabledProviders().map((p) => p.id)).toEqual(["simulator", "paypal"]);
    expect(paymentMethods().find((m) => m.id === "paypal")?.label).toBe("PayPal");
  });

  it("creates an order with our amount, custom_id and return URL, then redirects to PayPal", async () => {
    routes["POST /v2/checkout/orders"] = () => ({
      status: 201,
      json: { id: "ORDER1", status: "PAYER_ACTION_REQUIRED", links: [{ rel: "payer-action", href: "https://paypal.test/approve?token=ORDER1" }] },
    });
    const r = await placeOrder([{ sku: SKU, qty: 1 }], customer, "mu-standard", "paypal");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.redirectUrl).toBe("https://paypal.test/approve?token=ORDER1");
    const create = calls.find((c) => c.url === "/v2/checkout/orders")!;
    const body = create.body as { intent: string; purchase_units: { custom_id: string; amount: { currency_code: string; value: string } }[] };
    expect(body.intent).toBe("CAPTURE");
    expect(body.purchase_units[0].amount.currency_code).toBe("USD");
    const order = getOrder(r.ref)!;
    expect(body.purchase_units[0].amount.value).toBe((order.total_minor / 100).toFixed(2));
    expect(create.headers["PayPal-Request-Id"]).toBe(body.purchase_units[0].custom_id);
    expect(orderLinkForCheckout("paypal", "ORDER1")).toContain(`/order/${r.ref}?k=`);
  });

  it("captures on return and marks the order paid; a repeated return is idempotent", async () => {
    let custom = "";
    routes["POST /v2/checkout/orders"] = (c) => {
      custom = (c.body as { purchase_units: { custom_id: string }[] }).purchase_units[0].custom_id;
      return { status: 201, json: { id: "ORDER2", links: [{ rel: "payer-action", href: "https://paypal.test/a" }] } };
    };
    const r = await placeOrder([{ sku: SKU, qty: 1 }], customer, "mu-standard", "paypal");
    if (!r.ok) throw new Error(r.error);
    const total = getOrder(r.ref)!.total_minor;
    routes["POST /v2/checkout/orders/ORDER2/capture"] = () => ({ status: 201, json: captured("ORDER2", custom, (total / 100).toFixed(2)) });

    const p = paypalProvider(false);
    const res = await p.parseResult({ kind: "return", params: { token: "ORDER2" }, json: null, headers: new Headers() });
    expect(res).not.toBeNull();
    expect(res).not.toBe("ignore");
    if (!res || res === "ignore") return;
    expect(res.outcome).toBe("paid");
    applyPaymentResult("paypal", res, { token: "ORDER2" });
    expect(getOrder(r.ref)!.status).toBe("paid");
    expect(stockLevels()[SKU].onHand).toBe(4);

    // Already captured: PayPal answers 422, we read the order back instead.
    routes["POST /v2/checkout/orders/ORDER2/capture"] = () => ({ status: 422, json: { details: [{ issue: "ORDER_ALREADY_CAPTURED" }] } });
    routes["GET /v2/checkout/orders/ORDER2"] = () => ({ status: 200, json: captured("ORDER2", custom, (total / 100).toFixed(2)) });
    const again = await p.parseResult({ kind: "return", params: { token: "ORDER2" }, json: null, headers: new Headers() });
    if (!again || again === "ignore") throw new Error("expected a result");
    expect(again.eventKey).toBe(res.eventKey);
    applyPaymentResult("paypal", again, { token: "ORDER2" });
    expect(stockLevels()[SKU].onHand).toBe(4);
  });

  it("flags an amount mismatch instead of marking paid", async () => {
    let custom = "";
    routes["POST /v2/checkout/orders"] = (c) => {
      custom = (c.body as { purchase_units: { custom_id: string }[] }).purchase_units[0].custom_id;
      return { status: 201, json: { id: "ORDER3", links: [{ rel: "payer-action", href: "https://paypal.test/a" }] } };
    };
    const r = await placeOrder([{ sku: SKU, qty: 1 }], customer, "mu-standard", "paypal");
    if (!r.ok) throw new Error(r.error);
    routes["POST /v2/checkout/orders/ORDER3/capture"] = () => ({ status: 201, json: captured("ORDER3", custom, "0.01") });
    const res = await paypalProvider(false).parseResult({ kind: "return", params: { token: "ORDER3" }, json: null, headers: new Headers() });
    if (!res || res === "ignore") throw new Error("expected a result");
    applyPaymentResult("paypal", res, {});
    expect(getOrder(r.ref)!.status).not.toBe("paid");
  });

  it("marks the order cancelled when the shopper cancels on PayPal, and can retry", async () => {
    let custom = "";
    routes["POST /v2/checkout/orders"] = (c) => {
      const b = c.body as { purchase_units: { custom_id: string }[]; payment_source: { paypal: { experience_context: { cancel_url: string } } } };
      custom = b.purchase_units[0].custom_id;
      expect(b.payment_source.paypal.experience_context.cancel_url).toMatch(/\/api\/payments\/paypal\/return\?cancel=1$/);
      return { status: 201, json: { id: "ORDER4", links: [{ rel: "payer-action", href: "https://paypal.test/a" }] } };
    };
    const r = await placeOrder([{ sku: SKU, qty: 1 }], customer, "mu-standard", "paypal");
    if (!r.ok) throw new Error(r.error);
    routes["GET /v2/checkout/orders/ORDER4"] = () => ({ status: 200, json: { id: "ORDER4", status: "CREATED", purchase_units: [{ custom_id: custom, amount: { currency_code: "USD", value: "1.00" } }] } });
    const res = await paypalProvider(false).parseResult({ kind: "return", params: { token: "ORDER4", cancel: "1" }, json: null, headers: new Headers() });
    if (!res || res === "ignore") throw new Error("expected a result");
    expect(res.outcome).toBe("cancelled");
    applyPaymentResult("paypal", res, {});
    expect(getOrder(r.ref)!.status).toBe("cancelled");
    expect(calls.some((c) => c.url.endsWith("/capture"))).toBe(false);
  });

  it("rejects return tokens that aren't PayPal order ids without calling PayPal", async () => {
    const res = await paypalProvider(false).parseResult({ kind: "return", params: { token: "../../v1/x" }, json: null, headers: new Headers() });
    expect(res).toBeNull();
    expect(calls.filter((c) => c.url !== "/v1/oauth2/token")).toHaveLength(0);
  });

  it("drops webhooks PayPal doesn't verify, and ignores verified events we don't act on", async () => {
    const p = paypalProvider(false);
    const ev = { event_type: "PAYMENT.CAPTURE.COMPLETED", resource: { id: "CAPX", status: "COMPLETED", custom_id: "x", amount: { currency_code: "USD", value: "1.00" } } };
    routes["POST /v1/notifications/verify-webhook-signature"] = () => ({ status: 200, json: { verification_status: "FAILURE" } });
    expect(await p.parseResult({ kind: "webhook", params: {}, json: ev, headers: new Headers() })).toBeNull();

    routes["POST /v1/notifications/verify-webhook-signature"] = (c) => {
      expect((c.body as { webhook_id: string }).webhook_id).toBe("WH-TEST");
      return { status: 200, json: { verification_status: "SUCCESS" } };
    };
    const ok = await p.parseResult({ kind: "webhook", params: {}, json: ev, headers: new Headers() });
    expect(ok && ok !== "ignore" && ok.outcome).toBe("paid");
    expect(await p.parseResult({ kind: "webhook", params: {}, json: { event_type: "BILLING.PLAN.CREATED", resource: {} }, headers: new Headers() })).toBe("ignore");
  });

  it("treats a declined capture as failed", async () => {
    const p = paypalProvider(false);
    routes["POST /v1/notifications/verify-webhook-signature"] = () => ({ status: 200, json: { verification_status: "SUCCESS" } });
    const ev = { event_type: "PAYMENT.CAPTURE.DENIED", resource: { id: "CAPY", status: "DENIED", custom_id: "x", amount: { currency_code: "USD", value: "1.00" } } };
    const r = await p.parseResult({ kind: "webhook", params: {}, json: ev, headers: new Headers() });
    expect(r && r !== "ignore" && r.outcome).toBe("failed");
  });
});
