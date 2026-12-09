import { paymentsMode } from "@/lib/env";
import { peachProvider } from "./peach";
import { simulatorProvider } from "./simulator";
import type { PaymentProvider } from "./types";

export function activeProvider(): PaymentProvider | null {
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

export function providerById(id: string): PaymentProvider | null {
  const p = activeProvider();
  return p && p.id === id ? p : null;
}
