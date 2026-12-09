import { NextResponse } from "next/server";
import { flattenBody } from "./parse";
import { providerById } from "@/lib/payments";
import { applyPaymentResult } from "@/lib/orders";
import { flushOutbox } from "@/lib/email";
import { siteUrl } from "@/lib/env";

/**
 * Shared handler for the shopper redirect (return) and server webhook.
 * Both carry the same signed payload; applyPaymentResult is idempotent.
 */
export async function handleResult(req: Request, providerId: string, kind: "return" | "webhook") {
  const provider = providerById(providerId);
  if (!provider) return new NextResponse("Unknown or inactive payment provider", { status: 404 });
  const params = await flattenBody(req);
  const parsed = provider.parseResult(params);
  if (!parsed) {
    console.warn(`[payments] rejected ${kind} with invalid signature from ${providerId}`);
    if (kind === "webhook") return new NextResponse("Invalid signature", { status: 401 });
    return NextResponse.redirect(`${siteUrl()}/cart?payment=unverified`, 303);
  }
  const out = applyPaymentResult(provider.id, parsed, params);
  void flushOutbox();
  if (kind === "webhook") return NextResponse.json({ received: true, duplicate: out.duplicate });
  if (!out.orderRef || !out.accessKey) return NextResponse.redirect(`${siteUrl()}/cart`, 303);
  return NextResponse.redirect(`${siteUrl()}/order/${out.orderRef}?k=${out.accessKey}`, 303);
}
