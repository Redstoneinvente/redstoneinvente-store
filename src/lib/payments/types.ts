import type { Outcome } from "./signature";

export type CheckoutRequest = {
  merchantTxId: string;
  amountMinor: number;
  currency: string;
  orderRef: string;
  /** Absolute URLs */
  resultUrl: string;
  notificationUrl: string;
  cancelUrl: string;
};

export type ParsedResult = {
  /** Stable id of this notification for idempotency. */
  eventKey: string;
  merchantTxId: string;
  checkoutId: string | null;
  outcome: Outcome;
  code: string;
  description: string;
  amountMinor: number | null;
  currency: string | null;
};

export interface PaymentProvider {
  id: "peach" | "simulator";
  /** Returns the URL to send the shopper to, plus the provider's checkout id. */
  createCheckout(req: CheckoutRequest): Promise<{ redirectUrl: string; checkoutId: string | null }>;
  /** Verify and parse a result POST/webhook. Returns null if the signature is invalid. */
  parseResult(params: Record<string, string>): ParsedResult | null;
}
