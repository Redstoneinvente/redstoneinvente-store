// Saves a running store as static HTML for a review preview (see build-preview.sh).
// Usage: node scripts/crawl-preview.mjs <origin> <basePath> <outDir>
import fs from "node:fs";
import path from "node:path";

const [origin, base, out] = process.argv.slice(2);
const SKIP = /^\/(api|admin|dev|checkout|order)(\/|$)/;
const seen = new Set();
const queue = ["/", "/thanks"];
const save = (rel, body) => {
  const file = path.join(out, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
};

while (queue.length) {
  const p = queue.shift();
  if (seen.has(p)) continue;
  seen.add(p);
  const res = await fetch(origin + base + (p === "/" ? "" : p), { redirect: "manual" });
  if (res.status !== 200) {
    console.warn(`skip ${p}: ${res.status}`);
    continue;
  }
  let html = await res.text();
  if (/sandbox.paypal.com|class="testbar"|class="draft"|Open sandbox orders|PDF not uploaded yet/.test(html))
    throw new Error("Review-only content on " + p);
  // GitHub Pages needs a file extension to serve these as PNGs.
  for (const [, route] of html.matchAll(/content="https:\/\/redstoneinvente.github.io([^"?]+\/opengraph-image)\?/g)) {
    if (!route.startsWith(base + "/")) continue;
    const file = route.slice(base.length + 1) + ".png";
    if (!fs.existsSync(path.join(out, file))) {
      const image = await fetch(origin + route);
      if (!image.ok) throw new Error("Missing share image for " + p);
      save(file, Buffer.from(await image.arrayBuffer()));
    }
    html = html.replaceAll(route + "?", route + ".png?");
  }
  save(p === "/" ? "index.html" : `${p.slice(1)}/index.html`, html);
  console.log(`page ${p}`);
  const esc = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const m of html.matchAll(new RegExp(`href="${esc}(/[^"#?]*)?[^"]*"`, "g"))) {
    const link = (m[1] || "/").replace(/\/$/, "") || "/";
    if (SKIP.test(link) || /\.[a-z0-9]+$/i.test(link) || link.startsWith("/_next")) continue;
    if (!seen.has(link)) queue.push(link);
  }
}

// Route-generated files the pages reference.
for (const f of ["/icon.svg"]) {
  const res = await fetch(origin + base + f);
  if (res.ok) save(f.slice(1), Buffer.from(await res.arrayBuffer()));
}
const nf = await fetch(origin + base + "/__preview-not-found");
save("404.html", await nf.text());
fs.writeFileSync(path.join(out, "robots.txt"), "User-agent: *\nAllow: /\n");
fs.writeFileSync(path.join(out, ".nojekyll"), "");
const pages = fs.readdirSync(out, { recursive: true }).filter((f) => String(f).endsWith("index.html")).length;
console.log(`${pages} pages saved`);
if (!seen.has("/cart") || !fs.existsSync(path.join(out,"cart/index.html")) || pages < 10) {
  console.error("Too few pages saved; is the right server running on this port?");
  process.exit(1);
}
