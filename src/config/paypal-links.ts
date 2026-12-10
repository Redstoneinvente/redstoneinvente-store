/**
 * PAYPAL PAYMENT LINKS (serverless store, NEXT_PUBLIC_STORE_MODE=paypal-links)
 * ============================================================================
 * One PayPal payment link per SKU. The shopper pays on PayPal; PayPal collects
 * the delivery address, adds shipping for that address from the shipping
 * rates set in the PayPal Business account, and records the order. Price
 * and stock live in PayPal too, so they can't be changed from the browser.
 *
 * A SKU without a link shows "Checkout opens soon" instead of a buy button.
 * Links are created and updated through PayPal's API by scripts/paypal-links.ts,
 * which writes paypal-links.json. `live: false` marks sandbox links: the site
 * says so next to the button. Never create live links without the owner's
 * go-ahead.
 */
import links from "./paypal-links.json";

export type PaypalLink = { url: string; live: boolean; id?: string };

export const paypalLinks: Partial<Record<string, PaypalLink>> = links;

/**
 * Stock shown on the site in this mode (PayPal enforces the real count). Every
 * sellable SKU shows as in stock unless it's listed here as sold out.
 */
export const soldOut: string[] = [];
