/**
 * A tiny stand-in for PayPal's REST API, for the e2e run only.
 *   node tests/mock-paypal.cjs [port]   then start the store with
 *   PAYPAL_MODE=sandbox PAYPAL_API_URL=http://127.0.0.1:<port> PAYPAL_CLIENT_ID=x PAYPAL_CLIENT_SECRET=x PAYPAL_WEBHOOK_ID=x
 * GET /approve?token=ID plays the shopper approving on PayPal and redirects to the order's return_url.
 */
const http = require("node:http");
const port = Number(process.argv[2] || 4555);
const orders = new Map();
let n = 0;
const RUN = Date.now().toString(36).toUpperCase();

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(JSON.stringify(body));
};

http
  .createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const url = new URL(req.url, `http://127.0.0.1:${port}`);
      const body = raw.startsWith("{") ? JSON.parse(raw) : {};
      if (req.method === "POST" && url.pathname === "/v1/oauth2/token") return send(res, 200, { access_token: "MOCK", expires_in: 3600 });
      if (req.method === "POST" && url.pathname === "/v2/checkout/orders") {
        const id = `MOCK${RUN}${String(++n).padStart(4, "0")}`;
        const pu = body.purchase_units[0];
        orders.set(id, { id, pu, ctx: body.payment_source.paypal.experience_context, status: "PAYER_ACTION_REQUIRED" });
        return send(res, 201, { id, status: "PAYER_ACTION_REQUIRED", links: [{ rel: "payer-action", href: `http://127.0.0.1:${port}/approve?token=${id}` }] });
      }
      if (req.method === "GET" && url.pathname === "/approve") {
        const o = orders.get(url.searchParams.get("token"));
        if (!o) return send(res, 404, {});
        const cancel = !!url.searchParams.get("cancel");
        if (!cancel) o.status = "APPROVED";
        else o.status = "CREATED";
        const to = cancel ? o.ctx.cancel_url : o.ctx.return_url;
        const back = `${to}${to.includes("?") ? "&" : "?"}token=${o.id}${cancel ? "" : "&PayerID=MOCKPAYER"}`;
        res.writeHead(302, { location: back });
        return res.end();
      }
      const m = url.pathname.match(/^\/v2\/checkout\/orders\/([A-Z0-9]+)(\/capture)?$/);
      if (m) {
        const o = orders.get(m[1]);
        if (!o) return send(res, 404, { name: "RESOURCE_NOT_FOUND" });
        if (m[2]) {
          if (o.status === "COMPLETED") return send(res, 422, { name: "UNPROCESSABLE_ENTITY", details: [{ issue: "ORDER_ALREADY_CAPTURED" }] });
          if (o.status !== "APPROVED") return send(res, 422, { name: "UNPROCESSABLE_ENTITY", details: [{ issue: "ORDER_NOT_APPROVED" }] });
          o.status = "COMPLETED";
        }
        const captures = o.status === "COMPLETED" ? [{ id: `CAP${o.id}`, status: "COMPLETED", custom_id: o.pu.custom_id, amount: o.pu.amount }] : [];
        return send(res, m[2] ? 201 : 200, { id: o.id, status: o.status, purchase_units: [{ custom_id: o.pu.custom_id, amount: o.pu.amount, payments: { captures } }] });
      }
      if (url.pathname === "/v1/notifications/verify-webhook-signature") return send(res, 200, { verification_status: "FAILURE" });
      send(res, 404, {});
    });
  })
  .listen(port, "127.0.0.1", () => console.log(`mock PayPal on ${port}`));
