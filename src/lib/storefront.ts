import { LINKS_MODE } from "./base";
import fs from "node:fs";
import path from "node:path";
import { devices, variants, type Device, type Variant } from "@/config/catalog";
import { countryNames, shippingZones } from "@/config/shipping";
import { designsForDevice, getDesign, productPath } from "./catalog";
import { isProduction } from "./env";
import { visible } from "./fact";
import { stockLevels } from "./inventory";
import { sellability } from "./sellability";

export type VariantView = {
  sku: string;
  device: string;
  design: string;
  colorway: string;
  colorwayName: string;
  tone: string;
  href: string;
  price: number | null;
  testPrice: boolean;
  sellable: boolean;
  available: number;
  images: Variant["images"];
  render: Variant["render"];
};

export function variantView(v: Variant, stock = stockLevels()): VariantView {
  const s = sellability(v);
  return {
    sku: v.sku,
    device: v.device,
    design: v.design,
    colorway: v.colorway,
    colorwayName: v.colorwayName,
    tone: v.tone,
    href: productPath(v),
    price: s.price,
    testPrice: s.testPrice,
    sellable: s.sellable,
    available: s.sellable ? (stock[v.sku]?.available ?? 0) : 0,
    images: v.images,
    render: v.render,
  };
}

export function allVariantViews(): VariantView[] {
  const stock = stockLevels();
  return variants.map((v) => variantView(v, stock));
}

/** Public file under /public exists (printable PDFs, product images). */
export function publicFileExists(p: string): boolean {
  if (!p.startsWith("/") || p.includes("..")) return false;
  try {
    return fs.statSync(path.join(process.cwd(), "public", p)).isFile();
  } catch {
    return false;
  }
}

/** Size of a public file in bytes, or null if missing. */
export function publicFileSize(p: string): number | null {
  if (!publicFileExists(p)) return null;
  return fs.statSync(path.join(process.cwd(), "public", p)).size;
}

export function formatFileSize(bytes: number): string {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

export type PhysicalStatus = "on-sale" | "sold-out" | "in-development" | "none";

export type DeviceView = {
  device: Device;
  printable: boolean;
  physical: PhysicalStatus;
  fromPrice: number | null;
  testPrice: boolean;
  interest: boolean;
};

export function deviceView(d: Device, views = allVariantViews()): DeviceView {
  const vs = views.filter((v) => v.device === d.id);
  const sellable = vs.filter((v) => v.sellable);
  const inStock = sellable.filter((v) => v.available > 0);
  const prices = sellable.map((v) => v.price!).filter((p) => p != null);
  const physical: PhysicalStatus =
    inStock.length > 0 ? "on-sale" : sellable.length > 0 ? "sold-out" : vs.length > 0 ? "in-development" : "none";
  return {
    device: d,
    printable: !!d.printable && publicFileExists(d.printable.file),
    physical,
    fromPrice: prices.length ? Math.min(...prices) : null,
    testPrice: sellable.some((v) => v.testPrice),
    // Interest is offered wherever a physical skin is not currently buyable.
    interest: d.interest || physical === "in-development" || physical === "sold-out",
  };
}

export function allDeviceViews(): DeviceView[] {
  const views = allVariantViews();
  return devices.map((d) => deviceView(d, views));
}

export function designViews(deviceId: string) {
  const views = allVariantViews();
  return designsForDevice(deviceId).map((design) => {
    const vs = views.filter((v) => v.device === deviceId && v.design === design.id);
    const sellable = vs.filter((v) => v.sellable);
    return {
      design,
      variants: vs,
      sellable: sellable.length > 0,
      inStock: sellable.some((v) => v.available > 0),
      fromPrice: sellable.length ? Math.min(...sellable.map((v) => v.price!)) : null,
      testPrice: sellable.some((v) => v.testPrice),
    };
  });
}

export type GroupStatus = "in-stock" | "sold-out" | "coming-soon" | "in-development";

/** One card per model × design, for the shop grid and home. In-stock first. */
/**
 * Cards for the shop: one per model and design, with the Glow in the dark
 * finish as its own special-edition card. Both open the same product page.
 */
export function productGroups() {
  const views = allVariantViews();
  const groups = devices.flatMap((d) =>
    designsForDevice(d.id).flatMap((design) => {
      const all = views.filter((v) => v.device === d.id && v.design === design.id);
      return [false, true].flatMap((glow) => {
        const vs = all.filter((v) => (v.colorway === "glow") === glow);
        if (!vs.length) return [];
        const sellable = vs.filter((v) => v.sellable);
        const inStock = sellable.some((v) => v.available > 0);
        const prices = vs.map((v) => v.price).filter((p): p is number => p != null);
        const status: GroupStatus = inStock
          ? "in-stock"
          : sellable.length
            ? "sold-out"
            : design.stage === "concept"
              ? "in-development"
              : "coming-soon";
        const lead = vs.find((v) => v.sellable && v.available > 0) ?? vs.find((v) => v.render) ?? vs[0];
        return [{
          key: `${d.id}/${design.id}${glow ? "/glow" : ""}`,
          device: d,
          design,
          title: glow ? `${design.name} Glow` : design.name,
          edition: glow ? "Special edition" : design.edition,
          glow,
          variants: [lead, ...vs.filter((v) => v !== lead)],
          status,
          fromPrice: prices.length ? Math.min(...prices) : null,
          testPrice: vs.some((v) => v.testPrice && v.price != null),
          href: `/shop/${d.id}/${design.id}?colorway=${lead.colorway}`,
        }];
      });
    }),
  );
  const rank: Record<GroupStatus, number> = { "in-stock": 0, "sold-out": 1, "coming-soon": 2, "in-development": 3 };
  return groups.sort((a, b) => rank[a.status] - rank[b.status]);
}
export type ProductGroup = ReturnType<typeof productGroups>[number];

export const designName = (id: string) => getDesign(id)?.name ?? id;

export type ShippingOption = {
  label: string;
  carrier: string | null;
  tracked: boolean;
  estimate: string | null;
  /** Lowest charge (lightest weight band) in USD cents, or null if none may be shown. */
  from: number | null;
  bands?: { maxGrams: number; amount: number | null }[];
  /** True while the rate isn't confirmed (shown only in test/preview builds). */
  draft: boolean;
};

export type ShippingEstimate = { code: string; country: string; zone: string; options: ShippingOption[] };

/**
 * What to expect for shipping, per destination country, for the PayPal-links
 * store. Confirmed rates show their starting price; unconfirmed ones only in
 * test/preview builds, marked draft. PayPal adds the actual charge for the
 * buyer's address before they pay.
 */
export function shippingEstimates(): ShippingEstimate[] {
  const out: ShippingEstimate[] = [];
  for (const z of shippingZones) {
    if (!z.enabled && isProduction()) continue;
    const options: ShippingOption[] = z.rates.map((r) => {
      const e = visible(r.estimate);
      const lowest = r.type === "flat" ? (r.amount ?? null) : (r.bands?.[0]?.amount ?? null);
      // Informational postage estimates only. Checkout uses confirmed rates.
      const show = r.confirmed || !isProduction() || LINKS_MODE;
      return {
        label: r.label,
        carrier: r.carrier,
        tracked: r.tracked,
        estimate: e ? e.value : null,
        from: show ? lowest : null,
        bands: show ? r.bands : undefined,
        draft: !r.confirmed,
      };
    });
    for (const code of z.countries) out.push({ code, country: countryNames[code] ?? code, zone: z.name, options });
  }
  return out.sort((a, b) => (a.code === "MU" ? -1 : b.code === "MU" ? 1 : a.country.localeCompare(b.country)));
}
