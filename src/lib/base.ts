/**
 * Base path for static previews hosted under a sub-path (e.g. GitHub Pages
 * project sites). Empty for the real store. next/link and Next's own assets
 * handle it automatically; raw <a>/<img> paths to /public need withBase().
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const withBase = (p: string) => (p.startsWith("/") && !p.startsWith("//") ? `${BASE_PATH}${p}` : p);

/** Static preview build: no server, so cart totals, checkout and sign-ups are off. */
export const STATIC_PREVIEW = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1";

/**
 * Serverless store: every skin is bought through its own PayPal payment link
 * (src/config/paypal-links.ts). No cart, checkout or database at runtime, so
 * the whole store can be hosted as static files (GitHub Pages).
 */
export const LINKS_MODE = process.env.NEXT_PUBLIC_STORE_MODE === "paypal-links";
