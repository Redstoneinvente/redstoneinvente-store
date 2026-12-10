/**
 * Creates or updates one PayPal payment link per sellable SKU and writes them
 * to src/config/paypal-links.json (read by src/config/paypal-links.ts).
 *
 *   node --experimental-strip-types scripts/paypal-links.ts            # sandbox
 *   node --experimental-strip-types scripts/paypal-links.ts --dry-run  # print, change nothing
 *   node --experimental-strip-types scripts/paypal-links.ts --live     # live (owner's go-ahead only)
 *
 * Credentials: PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET, or none if a network
 * proxy adds them to requests to the token host. PAYPAL_API_URL overrides the
 * host used for API calls after sign-in (sign-in always uses api-m.*).
 * SITE_URL sets where PayPal sends the buyer after paying (/thanks/).
 *
 * Shipping is "PREFERENCE/PROFILE": PayPal charges the shipping rates set in
 * the PayPal Business account for the buyer's address. Re-running updates
 * existing links (matched by product_id = SKU) instead of duplicating them.
 */
import fs from "node:fs";
import path from "node:path";
import { designs, devices, IN_STOCK_MODELS, variants, type Variant } from "../src/config/catalog.ts";

const args = new Set(process.argv.slice(2));
const live = args.has("--live");
const dryRun = args.has("--dry-run");
if (live && process.env.PAYPAL_LIVE_CONFIRM !== "yes") {
  console.error("Live links need the owner's go-ahead. Set PAYPAL_LIVE_CONFIRM=yes to proceed.");
  process.exit(1);
}
const AUTH_HOST = live ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
const API = (process.env.PAYPAL_API_URL || AUTH_HOST).replace(/\/$/, "");
const SITE = (process.env.SITE_URL || "https://redstoneinvente.github.io/redstoneinvente-store").replace(/\/$/, "");
const OUT = path.join(import.meta.dirname, "..", "src", "config", "paypal-links.json");
const MAX_QTY = 10;

const money = (minor: number) => ({ currency_code: "USD", value: (minor / 100).toFixed(2) });

function sellable(v: Variant): boolean {
  const design = designs.find((d) => d.id === v.design);
  return (
    IN_STOCK_MODELS.includes(v.device) &&
    design?.stage !== "concept" &&
    v.purchase === "available" &&
    v.fitVerified &&
    v.productionApproved &&
    !!v.price?.confirmed &&
    v.images.length > 0
  );
}

function body(v: Variant) {
  const device = devices.find((d) => d.id === v.device)!;
  const design = designs.find((d) => d.id === v.design)!;
  const glow = v.colorway === "glow";
  const name = glow ? `${design.name} Glow skin, ${device.name}` : `${design.name} skin, ${v.colorwayName}, ${device.name}`;
  const description = [
    `Vinyl back skin cut for the ${device.name} only. It won't fit other Xperia models: check Settings > About phone before ordering.`,
    glow ? "Special edition: the white LED strips glow in the dark." : `${design.name} artwork, ${v.colorwayName.toLowerCase()} colourway.`,
    "Ships tracked from Mauritius. Phone not included.",
  ].join(" ");
  return {
    integration_mode: "LINK",
    type: "BUY_NOW",
    reusable: "MULTIPLE",
    return_url: `${SITE}/thanks/`,
    line_items: [
      {
        name,
        product_id: v.sku,
        description,
        unit_amount: money(v.price!.value),
        shipping: [{ type: "PREFERENCE", value: "PROFILE" }],
        collect_shipping_address: true,
        adjustable_quantity: { maximum: MAX_QTY },
      },
    ],
  };
}

async function token(): Promise<string> {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  const res = await fetch(`${AUTH_HOST}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...(id && secret ? { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` } : {}),
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`PayPal sign-in failed: HTTP ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

type Resource = { id: string; payment_link?: string; line_items?: { product_id?: string }[]; links?: { rel: string; href: string }[] };

async function call(t: string, method: string, p: string, data?: unknown, requestId?: string) {
  const res = await fetch(`${API}${p}`, {
    method,
    headers: {
      Authorization: `Bearer ${t}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(requestId ? { "PayPal-Request-Id": requestId } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${p}: HTTP ${res.status} ${text.slice(0, 800)}`);
  return text ? JSON.parse(text) : null;
}

async function existing(t: string): Promise<Map<string, Resource>> {
  const out = new Map<string, Resource>();
  let next: string | null = "/v1/checkout/payment-resources?page_size=50";
  while (next) {
    const page = (await call(t, "GET", next)) as { resources?: Resource[]; links?: { rel: string; href: string }[] };
    for (const r of page.resources ?? []) {
      const sku = r.line_items?.[0]?.product_id;
      if (sku) out.set(sku, r);
    }
    const href = page.links?.find((l) => l.rel === "next")?.href;
    next = href ? href.replace(/^https:\/\/[^/]+/, "") : null;
  }
  return out;
}

const linkOf = (r: Resource) => r.payment_link ?? r.links?.find((l) => l.rel === "payment_link")?.href ?? null;

const todo = variants.filter(sellable);
console.log(`${live ? "LIVE" : "Sandbox"}: ${todo.length} links, API ${API}, return to ${SITE}/thanks/`);
if (dryRun) {
  for (const v of todo) console.log(v.sku, JSON.stringify(body(v).line_items[0]));
  process.exit(0);
}

const t = await token();
const have = await existing(t);
const result: Record<string, { url: string; live: boolean; id: string }> = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
for (const v of todo) {
  const b = body(v);
  const prev = have.get(v.sku);
  let r: Resource;
  if (prev) {
    await call(t, "PUT", `/v1/checkout/payment-resources/${prev.id}`, b);
    r = (await call(t, "GET", `/v1/checkout/payment-resources/${prev.id}`)) as Resource;
    console.log("updated", v.sku, prev.id);
  } else {
    r = (await call(t, "POST", "/v1/checkout/payment-resources", b, `ri-${live ? "live" : "sbx"}-${v.sku}`)) as Resource;
    console.log("created", v.sku, r.id);
  }
  const url = linkOf(r);
  if (!url) throw new Error(`No payment_link for ${v.sku}`);
  result[v.sku] = { url, live, id: r.id };
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2) + "\n");
}
console.log(`Wrote ${path.relative(process.cwd(), OUT)}`);
