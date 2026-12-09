import crypto from "node:crypto";

/**
 * Peach Payments Checkout signing: sort parameter names, concatenate each
 * name immediately followed by its value (no separators), HMAC-SHA256 with the
 * secret token, hex-encode. The `signature` field itself is excluded.
 * Ref: developer.peachpayments.com/docs/checkout-authentication
 */
export function signParams(params: Record<string, string>, secret: string): string {
  const message = Object.keys(params)
    .filter((k) => k !== "signature")
    .sort()
    .map((k) => `${k}${params[k] ?? ""}`)
    .join("");
  return crypto.createHmac("sha256", secret).update(message, "utf8").digest("hex");
}

export function verifyParams(params: Record<string, string>, secret: string): boolean {
  const given = params.signature;
  if (!given || !/^[0-9a-f]{64}$/i.test(given)) return false;
  const expected = signParams(params, secret);
  return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(given.toLowerCase(), "hex"));
}

export type Outcome = "paid" | "pending" | "cancelled" | "failed" | "review";

/**
 * Classify a Peach / OPPWA result code.
 *  000.000.xxx, 000.100.1xx, 000.3xx, 000.6xx  successful
 *  000.400.0xx (not 03x), 000.400.100           successful, flagged for manual review
 *  000.200.xxx, 800.400.5xx, 100.400.500         pending
 *  100.396.101 (cancelled by user), 100.396.104 (expired / uncertain)
 *  anything else                                  failed
 */
export function classifyResultCode(code: string): Outcome {
  if (/^(000\.000\.|000\.100\.1|000\.[36])/.test(code)) return "paid";
  if (/^(000\.400\.0[^3]|000\.400\.100)/.test(code)) return "review";
  if (/^(000\.200|800\.400\.5|100\.400\.500)/.test(code)) return "pending";
  if (code === "100.396.101" || code === "100.396.104") return "cancelled";
  return "failed";
}

/** Flatten form or JSON bodies into the flat dotted keys Peach signs. */
export function flatten(obj: unknown, prefix = "", out: Record<string, string> = {}): Record<string, string> {
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>))
      flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else if (prefix) {
    out[prefix] = obj == null ? "" : String(obj);
  }
  return out;
}
