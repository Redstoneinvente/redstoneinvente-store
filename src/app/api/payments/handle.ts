import { NextResponse } from "next/server";
import { readBody } from "./parse";
import { providerById } from "@/lib/payments";
import { applyPaymentResult, orderLinkForCheckout } from "@/lib/orders";
import { flushOutbox } from "@/lib/email";
import { siteUrl } from "@/lib/env";

/**
 * Shared handler for the shopper redirect (return) and server webhook.
 * Both carry the same signed payload; applyPaymentResult is idempotent.
 */
export async function handleResult(req: Request, providerId: string, kind: "return" | "webhook") {
  const provider = providerById(providerId);
  if (!provider) return new NextResponse("Unknown or inactive payment provider", { status: 404 });
  const { params, json } = await readBody(req);
  let parsed;
  try {
    parsed = await provider.parseResult({ kind, params, json, headers: req.headers });
  } catch (e) {
    console.error(`[payments] ${providerId} ${kind} could not be checked`, e);
    if (kind === "webhook") return new NextResponse("Try again", { status: 503 });
    parsed = null;
  }
  if (parsed === "ignore") return NextResponse.json({ received: true, ignored: true });
  if (!parsed) {
    console.warn(`[payments] ${kind} from ${providerId} not verified or not a payment result`);
    if (kind === "webhook") return new NextResponse("Not verified", { status: 401 });
    // PayPal returns ?token=<its order id>: show our order (still unpaid) rather than the cart.
    const back = params.token ? orderLinkForCheckout(providerId, params.token) : null;
    return NextResponse.redirect(back ? `${siteUrl()}${back}` : `${siteUrl()}/cart?payment=unverified`, 303);
  }
  const out = applyPaymentResult(provider.id, parsed, params);
  void flushOutbox();
  if (kind === "webhook") return NextResponse.json({ received: true, duplicate: out.duplicate });
  if (!out.orderRef || !out.accessKey) return NextResponse.redirect(`${siteUrl()}/cart`, 303);
  return NextResponse.redirect(`${siteUrl()}/order/${out.orderRef}?k=${out.accessKey}`, 303);
}
