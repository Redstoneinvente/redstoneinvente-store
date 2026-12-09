import { classifyResultCode, verifyParams } from "./signature";
import type { ParsedResult } from "./types";

/** Parse a signed Peach-format result (also produced by the simulator). */
export function parseSignedResult(params: Record<string, string>, secret: string): ParsedResult | null {
  if (!secret || !verifyParams(params, secret)) return null;
  const code = params["result.code"] ?? "";
  const merchantTxId = params.merchantTransactionId ?? "";
  if (!code || !merchantTxId) return null;
  const amount = params.amount ? Math.round(Number(params.amount) * 100) : null;
  return {
    // One event per (payment id or checkout id) + result code: retries of the
    // same notification collapse, while a later, different result still applies.
    eventKey: `${params.id || params.checkoutId || merchantTxId}:${code}`,
    merchantTxId,
    checkoutId: params.checkoutId || null,
    outcome: classifyResultCode(code),
    code,
    description: params["result.description"] ?? "",
    amountMinor: amount != null && Number.isFinite(amount) ? amount : null,
    currency: params.currency || null,
  };
}
