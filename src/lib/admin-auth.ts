import crypto from "node:crypto";
import { headers } from "next/headers";

function eq(a: string, b: string) {
  const x = crypto.createHash("sha256").update(a).digest();
  const y = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(x, y);
}

/** Validate an HTTP Basic Authorization header against ADMIN_USER / ADMIN_PASSWORD. */
export function basicAuthOk(header: string | null): boolean {
  const pass = process.env.ADMIN_PASSWORD;
  if (!pass || pass.length < 12) return false; // admin disabled until a strong password is set
  const user = process.env.ADMIN_USER || "admin";
  if (!header?.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const i = decoded.indexOf(":");
  if (i < 0) return false;
  return eq(decoded.slice(0, i), user) && eq(decoded.slice(i + 1), pass);
}

/** Defence in depth: call from admin pages and every admin server action. */
export async function requireAdmin() {
  if (!basicAuthOk((await headers()).get("authorization"))) throw new Error("Unauthorized");
}
