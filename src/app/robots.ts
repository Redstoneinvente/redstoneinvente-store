import { connection } from "next/server";
import type { MetadataRoute } from "next";
import { isTestEnv, siteUrl } from "@/lib/env";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  if (isTestEnv()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/order", "/cart", "/checkout", "/dev"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
