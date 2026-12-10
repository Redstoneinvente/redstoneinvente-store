import { flatten } from "@/lib/payments/signature";

/** Accept form-encoded, JSON or query-string payloads; return flat string params and any JSON body. */
export async function readBody(req: Request): Promise<{ params: Record<string, string>; json: unknown }> {
  const url = new URL(req.url);
  const params: Record<string, string> = {};
  for (const [k, v] of url.searchParams) params[k] = v;
  if (req.method !== "POST") return { params, json: null };
  const type = req.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    const json = await req.json().catch(() => null);
    Object.assign(params, flatten(json ?? {}));
    return { params, json };
  }
  const text = await req.text();
  for (const [k, v] of new URLSearchParams(text)) params[k] = v;
  return { params, json: null };
}
