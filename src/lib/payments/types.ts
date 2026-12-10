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

/** What a return redirect or webhook delivered. */
export type ResultInput = {
  kind: "return" | "webhook";
  /** Query string and form/JSON body, flattened. */
  params: Record<string, string>;
  /** Parsed JSON body, when the body was JSON. */
  json: unknown;
  headers: Headers;
};

export type ProviderId = "peach" | "simulator" | "paypal";

export interface PaymentProvider {
  id: ProviderId;
  /** Shown to shoppers when more than one payment method is offered. */
  label: string;
  /** Returns the URL to send the shopper to, plus the provider's checkout id. */
  createCheckout(req: CheckoutRequest): Promise<{ redirectUrl: string; checkoutId: string | null }>;
  /** Verify and parse a result redirect or webhook. Null: unverified or unusable.
   *  "ignore": verified, but not an event that changes an order. */
  parseResult(input: ResultInput): Promise<ParsedResult | null | "ignore">;
}
