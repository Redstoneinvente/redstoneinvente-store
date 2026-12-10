import { type Fact, confirmed, draft } from "@/lib/fact";

/**
 * Business settings. Anything secret lives in environment variables, never here.
 * Contact details come from env so they can differ between staging and production.
 */
export const store = {
  name: "Redstoneinvente",
  tagline: "Precision-cut vinyl skins for Sony Xperia.",
  description:
    "Redstoneinvente makes precision-cut vinyl skins for Sony Xperia phones, designed around each model’s rear silhouette and camera module. Free printable paper skins too.",
  currency: "USD" as const,
  /** Locale used to format prices. */
  locale: "en-US",
  origin: { country: "MU", label: "Mauritius" },
  contactEmail: () => process.env.CONTACT_EMAIL || contacts.support,
  /** Public link to the original Reddit post(s), shown on About. Optional. */
  communityUrl: () => process.env.COMMUNITY_URL || null,
  legal: {
    trademark:
      "Sony and Xperia are trademarks of Sony Group Corporation or its affiliates. Redstoneinvente is an independent brand and is not affiliated with, endorsed by or sponsored by Sony.",
  },
  /**
   * Tax. Mode "none" shows no tax line. "inclusive" shows the included tax on
   * receipts; "exclusive" adds it at checkout. Confirm with your accountant.
   */
  tax: {
    mode: "none" as "none" | "inclusive" | "exclusive",
    rate: 0,
    label: "VAT",
  },
  /** Minutes stock is held for a shopper at the payment page. */
  reservationMinutes: 60,
  maxQtyPerLine: 10,
};

/** Public contact addresses (owner, Dec 2026). */
export const contacts = {
  founder: "pranav@redstoneinvente.com",
  support: "r.support@redstoneinvente.com",
  business: "r.business@redstoneinvente.com",
  press: "r.press@redstoneinvente.com",
};

/** Story copy, used on Home and About. Verified facts from the founder. */
export const story = {
  short:
    "Redstoneinvente started with free printable paper skins for the Xperia, shared on Reddit. The posts passed 150 upvotes, people asked for more models, and some asked for vinyl versions. The printables stay free. The vinyl skins are the purpose-made version.",
  founder: "Pranav Gowardun",
  location: "Mauritius",
};

export type PolicyId = "shipping" | "returns" | "privacy" | "terms";

/**
 * Policies. Drafts never render in production: the page shows a short
 * "being finalised, contact us" notice instead, and launch checks fail.
 */
export const policies: Record<PolicyId, { title: string; body: Fact<string[]> }> = {
  shipping: {
    title: "Shipping",
    body: draft([
      "Orders ship from Mauritius.",
      "Every order ships tracked. We use different couriers depending on the destination.",
      "Shipping for your address is calculated and shown before you pay.",
      "Delivery estimates are shown with each shipping option. They are estimates, not guarantees.",
      "You’ll receive an order confirmation by email, and tracking details if the shipping option includes tracking.",
    ]),
  },
  returns: {
    title: "Returns",
    body: confirmed([
      "You can return a skin within 14 days of delivery if it is unused and still in its unopened packaging.",
      "To start a return, email r.support@redstoneinvente.com with your order number.",
      "Skins that have been opened or applied can’t be returned.",
    ]),
  },
  privacy: {
    title: "Privacy",
    body: draft([
      "We collect the details needed to process and deliver your order: name, email, phone number and shipping address.",
      "Card and wallet payments are processed by our payment provider. We never see or store your full card details.",
      "If you register interest in a model, we store your email to tell you once when it becomes available. You can ask us to delete it at any time.",
      "We do not sell your data.",
    ]),
  },
  terms: {
    title: "Terms of sale",
    body: draft([
      "Your purchase is for the skin and any items explicitly listed in the package contents. Phones and cases are not included.",
      "Prices are shown in US dollars (USD).",
    ]),
  },
};

/** Installation guide. Publish only verified steps. */
export const installGuide: Fact<{ title: string; body: string }[]> = draft([
  { title: "Check the model", body: "Make sure the skin is for your exact phone. The model name is on the backing card and in your cart." },
  { title: "Clean the back", body: "Remove any case. Wipe the back of the phone so it is free of dust and oil, then let it dry completely." },
  { title: "Line up the camera cutout first", body: "Peel the skin from its liner. Hold it by the edges and align the camera module cutout before letting the rest touch the phone." },
  { title: "Lay it down and smooth outwards", body: "Work from the camera module towards the edges, pressing gently to push out air." },
  { title: "Press the edges", body: "Run a finger firmly around every edge and cutout." },
]);

export const faq: { q: string; a: Fact }[] = [
  {
    q: "How do I know which Xperia I have?",
    a: draft("Open Settings → About phone on your Xperia. The model name is shown there, e.g. “Xperia 1 VI”. Each skin is cut for one model only."),
  },
  {
    q: "Will an Xperia 1 VI skin fit an Xperia 1 V or 1 VII?",
    a: draft("No. Each skin is cut for one model. Choose the exact model shown in Settings → About phone."),
  },
  {
    q: "Is the phone or a case included?",
    a: draft("No. You’re buying the skin and anything listed under “In the box” on the product page. The phone and case are not included."),
  },
  {
    q: "Are the printable skins still free?",
    a: draft("Yes. The original printable paper skins remain free to download, with no sign-up."),
  },
];
