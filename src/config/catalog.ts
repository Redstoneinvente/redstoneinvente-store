/**
 * REDSTONEINVENTE CATALOG
 * =======================
 * This file is the single source of truth for devices, designs, colourways and
 * sellable variants (SKUs). Stock levels live in the database and are edited
 * in /admin; everything else is edited here and redeployed.
 *
 * Three statuses are deliberately independent (see docs/HANDOVER.md):
 *   1. device.printable   – a free printable PDF exists
 *   2. device.interest    – people can register interest in a physical skin
 *   3. variant.purchase   – a physical skin is verified and on sale
 *
 * A variant is only sold in production when ALL of these hold:
 *   purchase === "available", fitVerified, productionApproved,
 *   price.confirmed, at least one approved image, and stock > 0.
 * (See src/lib/sellability.ts.)
 *
 * Prices are integers in minor units of the store currency (MUR cents):
 *   MUR 1,250.00 => 125000
 */
import { type Fact, confirmed, draft } from "@/lib/fact";

export type DeviceId =
  | "xperia-1-vi"
  | "xperia-1-iv"
  | "xperia-1-v"
  | "xperia-1-vii"
  | "xperia-1-viii";

export type Device = {
  id: DeviceId;
  /** Exact customer-facing model name. Always shown with "Sony" in compatibility copy. */
  name: string;
  /** Short label used in compact UI (selectors, cart). */
  short: string;
  /** Launch focus device: shown first, featured on home. */
  featured?: boolean;
  /** Line drawing key in src/components/device-art.tsx */
  art: DeviceId;
  /** How a customer confirms they have this exact model. */
  identify: Fact;
  /** Look-alike models people confuse with this one. Shown on the product page. */
  notCompatibleWith: DeviceId[];
  /** Free printable paper skin. `file` is a path under /public. */
  printable?: {
    file: string;
    /** The designs in the PDF, in page order, each with a preview cut from its page. */
    designs: { name: string; preview: string }[];
    /** Printing instructions. Only state what the supplied PDF supports. */
    instructions: Fact<string[]> | null;
  };
  /** Whether visitors can register interest in a physical skin for this model. */
  interest: boolean;
};

export type DesignId = "teardown" | "shutter";

export type Design = {
  id: DesignId;
  name: string;
  /** One sentence, plain. Shown under the name. */
  summary: string;
  /** Longer description. Keep to verified statements about the artwork. */
  description: string;
  /**
   * "candidate": intended for sale, awaiting verification.
   * "concept":   artwork / fit / production not confirmed. Never purchasable,
   *              not even in test mode. Visitors can register interest.
   */
  stage: "candidate" | "concept";
};

export type ColorwayId = "light" | "dark" | "red" | "charcoal";

export type ProductImage = {
  /** Path under /public, e.g. /products/xperia-1-vi/teardown-dark/rear.jpg */
  src: string;
  alt: string;
  /** photo = real photograph; render = 3D/2D mockup (labelled on site); flat = flat artwork */
  kind: "photo" | "render" | "flat";
  /** Optional caption, e.g. "Camera module cutout, applied" */
  caption?: string;
  width: number;
  height: number;
};

export type Variant = {
  sku: string;
  device: DeviceId;
  design: DesignId;
  colorway: ColorwayId;
  colorwayName: string;
  /** Base tone for the placeholder render only (until real images exist). */
  tone: string;
  /** "available" is your switch to sell; it still requires the checks below. */
  purchase: "available" | "not-yet";
  fitVerified: boolean;
  productionApproved: boolean;
  /** Price in MUR minor units. Set confirmed:true when final. */
  price: Fact<number> | null;
  images: ProductImage[];
  /**
   * Measured packed weight in grams for one unit as shipped (skin, card,
   * sleeve). Leave null until weighed. Weight-based shipping rates will not
   * quote a cart containing an item without a measured weight.
   */
  packedWeightGrams: number | null;
  /** Optional per-variant compatibility note, e.g. case advice. */
  compatibilityNote?: Fact;
};

/** Facts shared by every skin of a design on a device. */
export type ProductFacts = {
  coverage: Fact<string[]> | null;
  /** Exactly what is in the package. */
  contents: Fact<string[]> | null;
  material: Fact<string[]> | null;
  caseCompatibility: Fact | null;
};

/* ------------------------------------------------------------------ */

/** Printing steps, taken from what the supplied PDFs contain (an A4 calibration page, then one design per page). */
const PRINT_STEPS = confirmed([
  "Print on A4 paper at 100% (“Actual size”). Turn off “Fit to page” and “Shrink to fit”.",
  "Page 1 is a calibration page. Measure the square: it should be exactly 50 × 50 mm. If it isn’t, your printer is scaling the page, so change the setting and print again.",
  "The pages after it hold one design each. Print only the ones you want.",
]);

export const devices: Device[] = [
  {
    id: "xperia-1-vi",
    name: "Sony Xperia 1 VI",
    short: "Xperia 1 VI",
    featured: true,
    art: "xperia-1-vi",
    identify: draft(
      "Open Settings → About phone. The model name should read “Xperia 1 VI”.",
    ),
    notCompatibleWith: ["xperia-1-v", "xperia-1-vii"],
    printable: {
      file: "/printables/xperia-1-vi.pdf",
      designs: [
        { name: "Detailed Light", preview: "/printables/previews/vi-2.webp" },
        { name: "Detailed Dark", preview: "/printables/previews/vi-3.webp" },
        { name: "Simplified Light", preview: "/printables/previews/vi-4.webp" },
        { name: "Simplified Dark", preview: "/printables/previews/vi-5.webp" },
      ],
      instructions: PRINT_STEPS,
    },
    interest: false,
  },
  {
    id: "xperia-1-iv",
    name: "Sony Xperia 1 IV",
    short: "Xperia 1 IV",
    art: "xperia-1-iv",
    identify: draft("Open Settings → About phone. The model name should read “Xperia 1 IV”."),
    notCompatibleWith: ["xperia-1-v"],
    printable: {
      file: "/printables/xperia-1-iv.pdf",
      designs: [
        { name: "Light", preview: "/printables/previews/iv-2.webp" },
        { name: "Red", preview: "/printables/previews/iv-3.webp" },
      ],
      instructions: PRINT_STEPS,
    },
    interest: true,
  },
  {
    id: "xperia-1-v",
    name: "Sony Xperia 1 V",
    short: "Xperia 1 V",
    art: "xperia-1-v",
    identify: draft("Open Settings → About phone. The model name should read “Xperia 1 V”."),
    notCompatibleWith: ["xperia-1-iv", "xperia-1-vi"],
    interest: true,
  },
  {
    id: "xperia-1-vii",
    name: "Sony Xperia 1 VII",
    short: "Xperia 1 VII",
    art: "xperia-1-vii",
    identify: draft("Open Settings → About phone. The model name should read “Xperia 1 VII”."),
    notCompatibleWith: ["xperia-1-vi"],
    interest: true,
  },
  {
    id: "xperia-1-viii",
    name: "Sony Xperia 1 VIII",
    short: "Xperia 1 VIII",
    art: "xperia-1-viii",
    identify: draft("Open Settings → About phone. The model name should read “Xperia 1 VIII”."),
    notCompatibleWith: ["xperia-1-vii"],
    printable: {
      file: "/printables/xperia-1-viii.pdf",
      designs: [
        { name: "Light", preview: "/printables/previews/viii-2.webp" },
        { name: "Dark", preview: "/printables/previews/viii-3.webp" },
      ],
      instructions: PRINT_STEPS,
    },
    interest: true,
  },
];

export const designs: Design[] = [
  {
    id: "teardown",
    name: "Teardown",
    summary: "Teardown-inspired artwork composed around the Xperia 1 VI camera module.",
    description:
      "An original design with an exposed-internals look, laid out around the rear silhouette and camera module of the Xperia 1 VI. It is teardown-inspired artwork, not a diagram of the phone’s actual hardware.",
    stage: "candidate",
  },
  {
    id: "shutter",
    name: "Shutter",
    summary: "Flat charcoal with restrained printed yellow accents around the camera system.",
    description:
      "A photography-inspired design: flat charcoal, with small printed yellow accents that draw attention to the camera system and the shutter button. In development.",
    stage: "concept",
  },
];

const teardownFacts: ProductFacts = {
  coverage: draft([
    "Back panel of the Xperia 1 VI",
    "Cutout around the camera module, flash and sensors",
    "Does not cover the frame, buttons or screen",
  ]),
  contents: draft(["1 × precision-cut vinyl back skin for Sony Xperia 1 VI"]),
  material: null, // Add only verified details: vinyl type, finish, thickness, adhesive.
  caseCompatibility: null,
};

export const productFacts: Partial<Record<`${DeviceId}/${DesignId}`, ProductFacts>> = {
  "xperia-1-vi/teardown": teardownFacts,
  "xperia-1-vi/shutter": {
    coverage: null,
    contents: null,
    material: null,
    caseCompatibility: null,
  },
};

export const variants: Variant[] = [
  {
    sku: "RI-X1VI-TDN-LGT",
    device: "xperia-1-vi",
    design: "teardown",
    colorway: "light",
    colorwayName: "Light",
    tone: "#E4E1DA",
    purchase: "not-yet",
    fitVerified: false,
    productionApproved: false,
    price: null,
    images: [
      { src: "/products/xperia-1-vi/teardown-light.webp", alt: "Teardown Light artwork for the Xperia 1 VI, full rear", kind: "flat", caption: "Full rear · Light", width: 817, height: 1800 },
      { src: "/products/xperia-1-vi/teardown-light-camera.webp", alt: "Teardown Light artwork, camera module area close-up", kind: "flat", caption: "Camera module area", width: 883, height: 838 },
    ],
    packedWeightGrams: null,
  },
  {
    sku: "RI-X1VI-TDN-DRK",
    device: "xperia-1-vi",
    design: "teardown",
    colorway: "dark",
    colorwayName: "Dark",
    tone: "#1E1E1F",
    purchase: "not-yet",
    fitVerified: false,
    productionApproved: false,
    price: null,
    images: [
      { src: "/products/xperia-1-vi/teardown-dark.webp", alt: "Teardown Dark artwork for the Xperia 1 VI, full rear", kind: "flat", caption: "Full rear · Dark", width: 817, height: 1800 },
      { src: "/products/xperia-1-vi/teardown-dark-camera.webp", alt: "Teardown Dark artwork, camera module area close-up", kind: "flat", caption: "Camera module area", width: 883, height: 838 },
    ],
    packedWeightGrams: null,
  },
  {
    sku: "RI-X1VI-TDN-RED",
    device: "xperia-1-vi",
    design: "teardown",
    colorway: "red",
    colorwayName: "Red",
    tone: "#8E1B1B",
    purchase: "not-yet",
    fitVerified: false,
    productionApproved: false,
    price: null,
    images: [],
    packedWeightGrams: null,
  },
  {
    sku: "RI-X1VI-SHT-CHR",
    device: "xperia-1-vi",
    design: "shutter",
    colorway: "charcoal",
    colorwayName: "Charcoal / printed yellow",
    tone: "#2A2A2B",
    purchase: "not-yet",
    fitVerified: false,
    productionApproved: false,
    price: null,
    images: [],
    packedWeightGrams: null,
  },
];

/**
 * TEST-MODE PRICE (development fixture). Used only when DEPLOY_ENV is local or
 * staging and a variant has no price. Never used in production.
 */
export const TEST_MODE_PRICE_MINOR = 99000;
