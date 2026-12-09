import { connection } from "next/server";
import type { MetadataRoute } from "next";
import { devices, policies } from "./sitemap-data";
import { siteUrl } from "@/lib/env";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const u = siteUrl();
  const fixed = ["", "/shop", "/printables", "/install", "/support", "/about"].map((p) => ({ url: `${u}${p}` }));
  return [
    ...fixed,
    ...devices.flatMap((d) => [{ url: `${u}/shop/${d.id}` }, ...d.designs.map((g) => ({ url: `${u}/shop/${d.id}/${g}` }))]),
    ...policies.map((p) => ({ url: `${u}/policies/${p}` })),
  ];
}
