/**
 * PAYPAL PAYMENT LINKS (serverless store, NEXT_PUBLIC_STORE_MODE=paypal-links)
 * ============================================================================
 * One PayPal payment link per SKU. The shopper pays on PayPal; PayPal collects
 * the delivery address, adds shipping for that address from the shipping
 * rates set in the PayPal Business account, and records the order. Price
 * and stock live in PayPal too, so they can't be changed from the browser.
 *
 * A SKU without a link shows "Checkout opens soon" instead of a buy button.
 * Links are created through PayPal's API (scripts/paypal-links.ts, to be
 * added once API access is set up) and pasted here.
 *
 * `live: false` marks sandbox links: the site says so next to the button.
 * Never set live links without the owner's go-ahead.
 */
export type PaypalLink = { url: string; live: boolean };

export const paypalLinks: Partial<Record<string, PaypalLink>> = {
  // "RI-X1VI-PRT-GLW": { url: "https://www.paypal.com/ncp/payment/XXXXXXXX", live: true },
};

/**
 * Stock shown on the site in this mode (PayPal enforces the real count). Every
 * sellable SKU shows as in stock unless it's listed here as sold out.
 */
export const soldOut: string[] = [];
