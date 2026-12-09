import { flatten } from "@/lib/payments/signature";

/** Accept form-encoded, JSON or query-string payloads; return flat string params. */
export async function flattenBody(req: Request): Promise<Record<string, string>> {
  const url = new URL(req.url);
  const out: Record<string, string> = {};
  for (const [k, v] of url.searchParams) out[k] = v;
  if (req.method !== "POST") return out;
  const type = req.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    Object.assign(out, flatten(await req.json().catch(() => ({}))));
  } else {
    const text = await req.text();
    for (const [k, v] of new URLSearchParams(text)) out[k] = v;
  }
  return out;
}
