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
 * Prices are integers in minor units of the store currency (see store.currency):
 *   USD 14.99 => 1499
 */
import { type Fact, confirmed, draft } from "../lib/fact.ts";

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

/**
 * The phone's own colours, as Sony names them (checked against Sony's product
 * pages and launch coverage, Dec 2026). Used only to preview a skin on the
 * customer's phone colour; it doesn't change what is ordered. The hex values
 * are approximations for the renders, not official colour values.
 */
export type PhoneColor = { id: string; name: string; hex: string };
export const PHONE_COLORS: Record<DeviceId, PhoneColor[]> = {
  "xperia-1-iv": [
    { id: "black", name: "Black", hex: "#1d1d1f" },
    { id: "ice-white", name: "Ice White", hex: "#e8e7e2" },
    { id: "purple", name: "Purple", hex: "#6b637e" },
  ],
  "xperia-1-v": [
    { id: "black", name: "Black", hex: "#1c1c1e" },
    { id: "platinum-silver", name: "Platinum Silver", hex: "#c5c7c8" },
    { id: "khaki-green", name: "Khaki Green", hex: "#5e6553" },
  ],
  "xperia-1-vi": [
    { id: "black", name: "Black", hex: "#1c1c1e" },
    { id: "platinum-silver", name: "Platinum Silver", hex: "#c5c7c8" },
    { id: "khaki-green", name: "Khaki Green", hex: "#5e6553" },
    { id: "scarlet", name: "Scarlet", hex: "#8c1f25" },
  ],
  "xperia-1-vii": [
    { id: "slate-black", name: "Slate Black", hex: "#26282b" },
    { id: "orchid-purple", name: "Orchid Purple", hex: "#8a7b97" },
    { id: "moss-green", name: "Moss Green", hex: "#4f5946" },
  ],
  "xperia-1-viii": [
    { id: "graphite-black", name: "Graphite Black", hex: "#29292b" },
    { id: "iolite-silver", name: "Iolite Silver", hex: "#b6bac4" },
    { id: "garnet-red", name: "Garnet Red", hex: "#6c1f28" },
    { id: "native-gold", name: "Native Gold", hex: "#b59f78" },
  ],
};

export type DesignId = "prototype" | "shutter";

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
  /** Shown as a badge, e.g. "Special edition". */
  edition?: string;
};

export type ColorwayId = "light" | "dark" | "red" | "charcoal" | "glow";

export type ProductImage = {
  /** Path under /public, e.g. /products/xperia-1-vi/prototype-dark/rear.jpg */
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
  /**
   * Skin layer for the on-site phone render (scripts/make-skins.py), and for
   * glow finishes the lights-off layer. Null: an outline illustration is shown.
   */
  render: { skin: string; night?: string } | null;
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
    printable: {
      // The PDF's page labels still read "Xperia 1 VI"; the artwork is sized for the 1 V.
      file: "/printables/xperia-1-v.pdf",
      designs: [
        { name: "Detailed Light", preview: "/printables/previews/v-2.webp" },
        { name: "Detailed Dark", preview: "/printables/previews/v-3.webp" },
        { name: "Simplified Light", preview: "/printables/previews/v-4.webp" },
        { name: "Simplified Dark", preview: "/printables/previews/v-5.webp" },
      ],
      instructions: PRINT_STEPS,
    },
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
    id: "prototype",
    name: "Prototype",
    summary: "Exposed-internals artwork with white LED strips, drawn around each model’s camera module.",
    description:
      "Our signature design: an exposed-internals look with white LED-style strips, drawn separately for each Xperia around its own rear silhouette and camera module. It is original artwork, not a diagram of the phone’s actual hardware.",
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

const deviceName: Record<DeviceId, string> = {
  "xperia-1-iv": "Sony Xperia 1 IV",
  "xperia-1-v": "Sony Xperia 1 V",
  "xperia-1-vi": "Sony Xperia 1 VI",
  "xperia-1-vii": "Sony Xperia 1 VII",
  "xperia-1-viii": "Sony Xperia 1 VIII",
};
const short = (d: DeviceId) => deviceName[d].replace("Sony ", "");

const backSkinFacts = (d: DeviceId, kind: string): ProductFacts => ({
  coverage: draft([`Back panel of the ${short(d)}`, "Cutout around the camera module", "Does not cover the frame, buttons or screen"]),
  contents: draft([`1 × ${kind} back skin for ${deviceName[d]}`]),
  material: null, // Add only verified details: vinyl type, finish, thickness, adhesive.
  caseCompatibility: null,
});

const ALL: DeviceId[] = ["xperia-1-iv", "xperia-1-v", "xperia-1-vi", "xperia-1-vii", "xperia-1-viii"];

export const productFacts: Partial<Record<`${DeviceId}/${DesignId}`, ProductFacts>> = {
  ...Object.fromEntries(ALL.map((d) => [`${d}/prototype`, backSkinFacts(d, "Prototype vinyl")])),
  "xperia-1-vi/shutter": { coverage: null, contents: null, material: null, caseCompatibility: null },
};

/**
 * On sale, per the owner (Dec 2026): Xperia 1 IV, 1 V, 1 VI and 1 VIII. Their
 * variants are switched on (purchase, fit, production). 1 VII is listed under
 * "Currently unsupported" and takes requests.
 */
export const IN_STOCK_MODELS: DeviceId[] = ["xperia-1-iv", "xperia-1-v", "xperia-1-vi", "xperia-1-viii"];
const code: Record<DeviceId, string> = {
  "xperia-1-iv": "X1IV",
  "xperia-1-v": "X1V",
  "xperia-1-vi": "X1VI",
  "xperia-1-vii": "X1VII",
  "xperia-1-viii": "X1VIII",
};
/** Models whose Prototype artwork exists (the printable PDFs). */
const ARTWORK_MODELS: DeviceId[] = ["xperia-1-iv", "xperia-1-v", "xperia-1-vi", "xperia-1-viii"];
const live = (d: DeviceId) =>
  IN_STOCK_MODELS.includes(d)
    ? ({ purchase: "available", fitVerified: true, productionApproved: true } as const)
    : ({ purchase: "not-yet", fitVerified: false, productionApproved: false } as const);

function prototype(d: DeviceId, colorway: "light" | "dark" | "red", tone: string): Variant {
  const name = colorway[0].toUpperCase() + colorway.slice(1);
  const skin = `/renders/${d}/prototype-${colorway}.webp`;
  return {
    sku: `RI-${code[d]}-PRT-${{ light: "LGT", dark: "DRK", red: "RED" }[colorway]}`,
    device: d,
    design: "prototype",
    colorway,
    colorwayName: name,
    tone,
    ...live(d),
    price: confirmed(999), // USD 9.99 (owner, Dec 2026)
    images: [{ src: skin, alt: `Prototype ${name} artwork for the ${short(d)}, cut to the rear outline`, kind: "flat", caption: `Artwork · ${name}`, width: 600, height: 1400 }],
    packedWeightGrams: null,
    render: { skin },
  };
}

/**
 * Glow in the dark: the special-edition finish of Prototype, USD 14.99, for
 * every model on sale (owner, Dec 2026). The white LED strips glow. 1 VII has
 * no Prototype artwork yet, so it shows an outline instead of a render.
 */
function glow(d: DeviceId): Variant {
  const art = ARTWORK_MODELS.includes(d);
  const skin = `/renders/${d}/glow-day.webp`;
  return {
    sku: `RI-${code[d]}-PRT-GLW`,
    device: d,
    design: "prototype",
    colorway: "glow",
    colorwayName: "Glow in the dark",
    tone: "#E2E9D3",
    ...live(d),
    price: confirmed(1499),
    images: art ? [{ src: skin, alt: `Prototype Glow in the dark skin for the ${short(d)}, render`, kind: "render", caption: "Render · daylight", width: 600, height: 1400 }] : [],
    packedWeightGrams: null,
    render: art ? { skin, night: `/renders/${d}/glow-night.webp` } : null,
  };
}

export const variants: Variant[] = [
  prototype("xperia-1-vi", "light", "#E4E1DA"),
  prototype("xperia-1-vi", "dark", "#1E1E1F"),
  {
    sku: "RI-X1VI-PRT-RED",
    device: "xperia-1-vi",
    design: "prototype",
    colorway: "red",
    colorwayName: "Red",
    tone: "#8E1B1B",
    purchase: "not-yet", // No Xperia 1 VI red artwork yet.
    fitVerified: false,
    productionApproved: false,
    price: null,
    images: [],
    packedWeightGrams: null,
    render: null,
  },
  prototype("xperia-1-v", "light", "#E4E1DA"),
  prototype("xperia-1-v", "dark", "#1E1E1F"),
  prototype("xperia-1-iv", "light", "#E4E1DA"),
  prototype("xperia-1-iv", "red", "#C8322B"),
  prototype("xperia-1-viii", "light", "#E4E1DA"),
  prototype("xperia-1-viii", "dark", "#232326"),
  ...ALL.map(glow),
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
    render: null,
  },
];

/**
 * TEST-MODE PRICE (development fixture). Used only when DEPLOY_ENV is local or
 * staging and a variant has no price. Never used in production.
 */
export const TEST_MODE_PRICE_MINOR = 1299; // USD 12.99
