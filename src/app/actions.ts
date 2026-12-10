"use server";

import { z } from "zod";
import { devices, designs } from "@/config/catalog";
import { countryNames } from "@/config/shipping";
import { store } from "@/config/store";
import { db } from "@/lib/db";
import { checkoutOpen } from "@/lib/launch";
import { available } from "@/lib/inventory";
import { placeOrder, retryPayment } from "@/lib/orders";
import { paymentMethods } from "@/lib/payments";
import { buildQuote, shippingCountries, type Quote } from "@/lib/quote";
import { getVariant, variantLabel } from "@/lib/catalog";

/* ---------------- Interest ---------------- */

export type InterestState = { ok: boolean; message: string } | null;

const interestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  device: z.string().refine((d) => d === "other" || devices.some((x) => x.id === d)),
  design: z.string().optional(),
  other: z.string().trim().max(80).optional(),
  website: z.string().max(0).optional(), // honeypot
});

export async function registerInterest(_: InterestState, form: FormData): Promise<InterestState> {
  const parsed = interestSchema.safeParse({
    email: form.get("email"),
    device: form.get("device"),
    design: (form.get("design") as string) || undefined,
    other: (form.get("other") as string) || undefined,
    website: (form.get("website") as string) || undefined,
  });
  if (!parsed.success) {
    const emailBad = parsed.error.issues.some((i) => i.path[0] === "email");
    return { ok: false, message: emailBad ? "Please enter a valid email address." : "Please choose your Xperia model." };
  }
  const { email, device, design, other } = parsed.data;
  if (device === "other" && !other) return { ok: false, message: "Tell us which model you have." };
  const designId = design && designs.some((d) => d.id === design) ? design : "";
  db()
    .prepare("INSERT OR IGNORE INTO interest (email, device, design, other) VALUES (?, ?, ?, ?)")
    .run(email, device, designId, other ?? null);
  return {
    ok: true,
    message: "Thanks. We’ll email you once if a vinyl skin for this model becomes available. No newsletter.",
  };
}

/* ---------------- Cart quote ---------------- */

const linesSchema = z
  .array(z.object({ sku: z.string().max(40), qty: z.number().int().min(1).max(store.maxQtyPerLine) }))
  .max(50);

export type CartLineView = {
  sku: string;
  qty: number;
  device: string;
  deviceId: string;
  title: string;
  design: string;
  colorway: string;
  tone: string;
  href: string;
  unit: number | null;
  available: number;
  problem: string | null;
};

export type CartQuote = {
  lines: CartLineView[];
  quote: Quote;
  countries: { code: string; name: string }[];
  checkout: { open: boolean; reason: string | null };
  methods: { id: string; label: string }[];
};

/** Authoritative cart view: server prices, stock, shipping and totals. */
export async function quoteCart(
  rawLines: { sku: string; qty: number }[],
  country: string | null,
  rateId: string | null,
): Promise<CartQuote> {
  const parsed = linesSchema.safeParse(rawLines);
  const lines = parsed.success ? parsed.data : [];
  const quote = buildQuote(lines, country, rateId, (sku) => available(sku));
  const views: CartLineView[] = lines.map((l) => {
    const v = getVariant(l.sku);
    const ql = quote.lines.find((x) => x.sku === l.sku);
    const p = quote.problems.find((x) => x.sku === l.sku);
    const lab = v ? variantLabel(v) : null;
    return {
      sku: l.sku,
      qty: l.qty,
      device: lab?.device ?? "Unknown item",
      deviceId: v?.device ?? "",
      title: lab?.title ?? l.sku,
      design: lab?.design ?? "",
      colorway: lab?.colorway ?? "",
      tone: v?.tone ?? "#999",
      href: v ? `/shop/${v.device}/${v.design}?colorway=${v.colorway}` : "/shop",
      unit: ql?.unit ?? null,
      available: v ? available(l.sku) : 0,
      problem: !p
        ? null
        : p.kind === "stock"
          ? p.available === 0
            ? "Out of stock"
            : `Only ${p.available} left`
          : p.kind === "qty"
            ? `Maximum ${p.max} per order`
            : "No longer available",
    };
  });
  return {
    lines: views,
    quote,
    countries: shippingCountries().map((code) => ({ code, name: countryNames[code] ?? code })),
    checkout: checkoutOpen(),
    methods: paymentMethods(),
  };
}

/* ---------------- Checkout ---------------- */

const checkoutSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  name: z.string().trim().min(2, "Enter your full name").max(120),
  phone: z.string().trim().min(6, "Enter a phone number for the courier").max(40),
  line1: z.string().trim().min(3, "Enter your street address").max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, "Enter your town or city").max(100),
  region: z.string().trim().max(100).optional(),
  postcode: z.string().trim().max(20).optional(),
  country: z.string().length(2),
  rate: z.string().min(1, "Choose a shipping option"),
  confirmModel: z.literal("on", { message: "Please confirm your phone model" }),
  method: z.string().max(20).optional(),
});

export type CheckoutState =
  | { ok: true; redirectUrl: string }
  | { ok: false; error: string; fields?: Record<string, string>; changed?: boolean }
  | null;

export async function startCheckout(rawLines: { sku: string; qty: number }[], form: FormData): Promise<CheckoutState> {
  const gate = checkoutOpen();
  if (!gate.open) return { ok: false, error: gate.reason ?? "Checkout is not open yet." };
  const lines = linesSchema.safeParse(rawLines);
  if (!lines.success || lines.data.length === 0) return { ok: false, error: "Your cart is empty." };
  const data = Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
  const parsed = checkoutSchema.safeParse(data);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fields };
  }
  const f = parsed.data;
  if (!shippingCountries().includes(f.country)) return { ok: false, error: "We don’t ship to that country yet." };
  const r = await placeOrder(
    lines.data,
    {
      email: f.email,
      name: f.name,
      phone: f.phone,
      address: { line1: f.line1, line2: f.line2, city: f.city, region: f.region, postcode: f.postcode, country: f.country },
    },
    f.rate,
    f.method,
  );
  if (!r.ok) return { ok: false, error: r.error, changed: !!r.problems?.length };
  return { ok: true, redirectUrl: r.redirectUrl };
}

export async function retryOrderPayment(ref: string, key: string, method?: string): Promise<CheckoutState> {
  const gate = checkoutOpen();
  if (!gate.open) return { ok: false, error: gate.reason ?? "Checkout is not open." };
  const r = await retryPayment(ref, key, typeof method === "string" ? method.slice(0, 20) : undefined);
  if (!r.ok) return { ok: false, error: r.error };
  return { ok: true, redirectUrl: r.redirectUrl };
}
