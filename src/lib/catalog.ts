import {
  devices,
  designs,
  variants,
  productFacts,
  type DeviceId,
  type DesignId,
  type Variant,
  type ProductFacts,
} from "@/config/catalog";

export const getDevice = (id: string) => devices.find((d) => d.id === id) ?? null;
export const getDesign = (id: string) => designs.find((d) => d.id === id) ?? null;
export const getVariant = (sku: string) => variants.find((v) => v.sku === sku) ?? null;

export const variantsFor = (device: string, design?: string) =>
  variants.filter((v) => v.device === device && (!design || v.design === design));

export const designsForDevice = (device: string) =>
  designs.filter((d) => variants.some((v) => v.device === device && v.design === d.id));

export const factsFor = (device: DeviceId, design: DesignId): ProductFacts =>
  productFacts[`${device}/${design}`] ?? {
    coverage: null,
    contents: null,
    material: null,
    caseCompatibility: null,
  };

export const productPath = (v: Pick<Variant, "device" | "design" | "colorway">) =>
  `/shop/${v.device}/${v.design}?colorway=${v.colorway}`;

/** Human label used everywhere an item is listed: cart, checkout, emails, admin. */
export function variantLabel(v: Variant) {
  const device = getDevice(v.device)!;
  const design = getDesign(v.design)!;
  return {
    device: device.name,
    deviceShort: device.short,
    design: design.name,
    colorway: v.colorwayName,
    title: `${design.name} skin — ${v.colorwayName}`,
  };
}

/** Sanity checks on the static catalog; run by tests and the launch check. */
export function validateCatalog(): string[] {
  const errors: string[] = [];
  const skus = new Set<string>();
  for (const v of variants) {
    if (skus.has(v.sku)) errors.push(`Duplicate SKU ${v.sku}`);
    skus.add(v.sku);
    if (!getDevice(v.device)) errors.push(`${v.sku}: unknown device ${v.device}`);
    if (!getDesign(v.design)) errors.push(`${v.sku}: unknown design ${v.design}`);
    if (v.price && (!Number.isInteger(v.price.value) || v.price.value <= 0))
      errors.push(`${v.sku}: price must be a positive integer of minor units`);
    if (v.packedWeightGrams !== null && !(v.packedWeightGrams > 0))
      errors.push(`${v.sku}: packedWeightGrams must be positive or null`);
  }
  return errors;
}
