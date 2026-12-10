import { store } from "@/config/store";
import { paymentsMode, paypalMode } from "@/lib/env";
import { peachProvider } from "./peach";
import { PAYPAL_CURRENCIES, paypalProvider } from "./paypal";
import { simulatorProvider } from "./simulator";
import type { PaymentProvider } from "./types";

/** The card provider (Peach, or the local simulator), from PAYMENTS_MODE. */
export function cardProvider(): PaymentProvider | null {
  switch (paymentsMode()) {
    case "simulator":
      return simulatorProvider();
    case "peach-sandbox":
      return peachProvider(false);
    case "peach-live":
      return peachProvider(true);
    default:
      return null;
  }
}

/** PayPal Checkout, from PAYPAL_MODE. Hidden when PayPal can't take the store currency. */
export function paypal(): PaymentProvider | null {
  const m = paypalMode();
  if (m === "disabled" || !PAYPAL_CURRENCIES.includes(store.currency)) return null;
  return paypalProvider(m === "live");
}

/** Every payment method customers can use right now, card first. */
export function enabledProviders(): PaymentProvider[] {
  return [cardProvider(), paypal()].filter((p): p is PaymentProvider => !!p);
}

/** The default method (card when on, otherwise PayPal). */
export function activeProvider(): PaymentProvider | null {
  return enabledProviders()[0] ?? null;
}

export function providerById(id: string): PaymentProvider | null {
  return enabledProviders().find((p) => p.id === id) ?? null;
}

/** What the checkout form shows: id and customer-facing label of each method. */
export function paymentMethods(): { id: string; label: string }[] {
  return enabledProviders().map((p) => ({ id: p.id, label: p.label }));
}
