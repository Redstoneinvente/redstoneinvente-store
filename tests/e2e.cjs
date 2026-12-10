/**
 * End-to-end checks against a running store in local/simulator mode.
 *   DEPLOY_ENV=local PAYMENTS_MODE=simulator npm run dev   (after scripts/seed-dev.ts)
 *   node tests/e2e.cjs [baseUrl]
 * Uses the system Playwright. Exits non-zero on the first failed check.
 */
const { chromium, devices } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const BASE = process.argv[2] || "http://localhost:3000";
const ADMIN = { username: "admin", password: process.env.ADMIN_PASSWORD || "local-admin-pass-123" };
let passed = 0;
const step = async (name, fn) => {
  try {
    await fn();
    passed++;
    console.log("✔", name);
  } catch (e) {
    console.error("✘", name, "\n ", e.message);
    process.exitCode = 1;
    throw e;
  }
};

async function setStock(browser, sku, n) {
  const ctx = await browser.newContext({ httpCredentials: ADMIN });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/admin/stock`);
  await p.fill(`input[name="stock:${sku}"]`, String(n));
  await p.click("text=Save stock");
  await p.waitForURL(/saved=1/);
  await ctx.close();
}

async function checkout(page, country = "MU", method) {
  await page.goto(`${BASE}/checkout?country=${country}`);
  await page.fill("#f-email", "buyer@example.com");
  await page.fill("#f-phone", "+230 5000 0000");
  await page.fill("#f-name", "Test Buyer");
  await page.fill("#f-line1", "1 Royal Road");
  await page.fill("#f-city", "Port Louis");
  await page.check('input[name="confirmModel"]');
  if (method) await page.check(`input[name="method"][value="${method}"]`);
  await page.click("button.btn-block");
  if (!method || method === "simulator") await page.waitForURL(/\/dev\/pay\//);
}

(async () => {
  const browser = await chromium.launch();
  try {
    // Reset stock for a predictable run.
    await setStock(browser, "RI-X1VI-PRT-LGT", 12);
    await setStock(browser, "RI-X1VI-PRT-DRK", 3);
    await setStock(browser, "RI-X1VIII-PRT-DRK", 0);

    const ctx = await browser.newContext({ ...devices["iPhone 13"] });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await step("direct variant link opens the product with compatibility visible", async () => {
      await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=light`);
      await page.getByRole("heading", { level: 1, name: "Prototype skin for Xperia 1 VI" }).waitFor();
      await page.getByText("Fits Sony Xperia 1 VI", { exact: true }).waitFor();
      await page.getByText("Colourway: Light").waitFor();
      assert.match(await page.title(), /Prototype skin for Sony Xperia 1 VI — Light/);
      const og = await page.locator('meta[property="og:image"]').getAttribute("content");
      assert.ok(og && og.includes("opengraph-image"));
    });

    await step("colourway switch updates the URL and selection", async () => {
      const sw = page.getByRole("switch", { name: "Dark colourway" });
      assert.equal(await sw.getAttribute("aria-checked"), "false");
      await sw.click();
      await page.waitForURL(/colorway=dark/);
      assert.equal(await sw.getAttribute("aria-checked"), "true");
      await page.getByText("Colourway: Dark").waitFor();
      await page.getByText("In stock — 3 left").waitFor();
      await page.getByRole("img", { name: /Prototype Dark artwork/ }).first().waitFor();
      // keyboard: Space toggles back to Light
      await sw.focus();
      await page.keyboard.press("Space");
      await page.waitForURL(/colorway=light/);
      await page.getByText("Colourway: Light").waitFor();
      // a fresh load of a ?colorway= link lands on that colourway
      await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=dark`);
      assert.equal(await page.getByRole("switch", { name: "Dark colourway" }).getAttribute("aria-checked"), "true");
    });

    await step("out-of-stock variant offers interest instead of add to cart", async () => {
      await page.goto(`${BASE}/shop/xperia-1-viii/prototype?colorway=dark`);
      await page.getByText("Out of stock", { exact: true }).waitFor();
      assert.equal(await page.locator(".pdp-buy button:has-text('Add to cart'):visible").count(), 0);
      await page.getByRole("button", { name: "Register interest" }).waitFor();
    });

    await step("concept design is not purchasable", async () => {
      await page.goto(`${BASE}/shop/xperia-1-vi/shutter`);
      await page.locator(".pdp-head").getByText("In development", { exact: true }).waitFor();
      assert.equal(await page.locator(".pdp-buy button:has-text('Add to cart'):visible").count(), 0);
    });

    await step("glow option on the Prototype page: price, lights switch, every model", async () => {
      await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=light`);
      assert.equal(await page.getByRole("switch", { name: "Lights off" }).isVisible(), false);
      await page.locator(".glow-pick").click();
      await page.waitForURL(/colorway=glow/);
      await page.locator(".pdp-head").getByText("$14.99").first().waitFor();
      await page.getByText("Colourway: Glow in the dark").waitFor();
      await page.getByRole("switch", { name: "Lights off" }).click();
      await page.waitForFunction(() => document.querySelector("[data-glow-set]")?.getAttribute("data-lights") === "off");
      // 1 V and 1 VII: Glow is the only finish, and it can be bought (test mode)
      await page.goto(`${BASE}/shop/xperia-1-v/prototype`);
      await page.locator(".pdp-buy button:has-text('Add to cart'):visible").first().waitFor();
    });

    await step("add to cart, change quantity, remove item", async () => {
      await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=light`);
      await page.click('.pdp-buy button[aria-label="Increase quantity"]:visible');
      await page.click(".pdp-buy button:has-text('Add to cart'):visible");
      await page.getByText("Added Prototype — Light").waitFor();
      await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=dark`);
      await page.click(".pdp-buy button:has-text('Add to cart'):visible");
      await page.goto(`${BASE}/cart`);
      await page.locator(".line-device", { hasText: "For Sony Xperia 1 VI" }).first().waitFor();
      assert.equal(await page.locator(".line").count(), 2);
      assert.equal(await page.locator(".cart-count").innerText(), "3");
      const light = page.locator(".line", { hasText: "Light" });
      await light.locator('button[aria-label="Increase quantity"]').click();
      await page.waitForFunction(() => document.querySelector(".cart-count")?.textContent === "4");
      await page.locator(".line", { hasText: "Dark" }).locator("button:has-text('Remove')").click();
      await page.waitForFunction(() => document.querySelectorAll(".line").length === 1);
      await page.getByText("$38.97").first().waitFor(); // 3 × test price $12.99
      await page.locator(".totals .grand", { hasText: "$43.97" }).waitFor(); // + $5.00 test shipping
    });

    await step("checkout validates required fields", async () => {
      await page.goto(`${BASE}/checkout`);
      await page.locator(".summary").getByText("For Sony Xperia 1 VI").waitFor();
      await page.click("button.btn-block");
      await page.getByText("Please check the highlighted fields.").waitFor();
      await page.getByText("Please confirm your phone model").waitFor();
    });

    let orderUrl;
    await step("complete a sandbox (simulator) order", async () => {
      await checkout(page);
      await page.getByText("Development payment simulator").waitFor();
      await page.click('button[data-sim="approve"]');
      await page.waitForURL(/\/order\/RI-/);
      orderUrl = page.url();
      await page.getByRole("heading", { name: "Thank you. Your order is confirmed." }).waitFor();
      await page.getByText("For Sony Xperia 1 VI").waitFor();
      await page.getByText("3 × Prototype skin — Light").waitFor();
      await page.waitForFunction(() => document.querySelector(".cart-count")?.textContent === "0");
    });

    await step("stock was decremented by the paid order", async () => {
      await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=light`);
      await page.locator(".pdp-head [data-v]:not([hidden])").getByText("In stock", { exact: true }).waitFor(); // 9 left (>5 shows plain)
      const actx = await browser.newContext({ httpCredentials: ADMIN });
      const a = await actx.newPage();
      await a.goto(`${BASE}/admin/stock`);
      assert.equal(await a.inputValue('input[name="stock:RI-X1VI-PRT-LGT"]'), "9");
      await actx.close();
    });

    await step("declined payment, then cancel, then retry succeeds", async () => {
      await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=dark`);
      await page.click(".pdp-buy button:has-text('Add to cart'):visible");
      await checkout(page);
      await page.click('button[data-sim="decline"]');
      await page.getByRole("heading", { name: "Payment didn’t go through." }).waitFor();
      await page.click("text=Try payment again");
      await page.waitForURL(/\/dev\/pay\//);
      await page.click('button[data-sim="cancel"]');
      await page.getByRole("heading", { name: "Payment cancelled." }).waitFor();
      await page.click("text=Try payment again");
      await page.waitForURL(/\/dev\/pay\//);
      await page.click('button[data-sim="approve"]');
      await page.getByRole("heading", { name: "Thank you. Your order is confirmed." }).waitFor();
    });

    if (process.env.E2E_PAYPAL) {
      await step("PayPal: shopper chooses PayPal, approves, order is paid", async () => {
        await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=dark`);
        await page.click(".pdp-buy button:has-text('Add to cart'):visible");
        await page.goto(`${BASE}/checkout`);
        await page.getByText("Pay with your PayPal account").waitFor();
        await checkout(page, "MU", "paypal");
        await page.waitForURL(/\/order\/RI-/);
        await page.getByRole("heading", { name: "Thank you. Your order is confirmed." }).waitFor();
      });
      await step("PayPal: cancel on PayPal, then retry with PayPal", async () => {
        await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=dark`);
        await page.click(".pdp-buy button:has-text('Add to cart'):visible");
        let once = true;
        await page.route("**/approve?*", (r) => {
          const url = once ? r.request().url() + "&cancel=1" : r.request().url();
          once = false;
          return r.continue({ url });
        });
        await checkout(page, "MU", "paypal");
        await page.getByRole("heading", { name: "Payment cancelled." }).waitFor();
        await page.click("text=Try payment again");
        await page.getByRole("heading", { name: "Thank you. Your order is confirmed." }).waitFor();
        await page.unroute("**/approve?*");
      });
      await step("PayPal: unverified webhook is rejected", async () => {
        const r = await page.request.post(`${BASE}/api/payments/paypal/webhook`, {
          data: { event_type: "PAYMENT.CAPTURE.COMPLETED", resource: { id: "X", status: "COMPLETED", custom_id: "x" } },
        });
        assert.equal(r.status(), 401);
      });
    }

    await step("duplicate payment notifications are ignored", async () => {
      // Re-post the approved simulator result for the first order to the webhook twice.
      const ref = new URL(orderUrl).pathname.split("/").pop();
      const tx = `${ref.replace("-", "")}A1`;
      const sim = await ctx.newPage();
      // The simulator page for a paid attempt still renders its signed forms.
      await sim.goto(`${BASE}/dev/pay/${tx}`);
      const fields = await sim.locator('form:has(button[data-sim="approve"]) input').evaluateAll((els) =>
        Object.fromEntries(els.map((e) => [e.name, e.value])),
      );
      const body = new URLSearchParams(fields).toString();
      const headers = { "content-type": "application/x-www-form-urlencoded" };
      const r1 = await sim.request.post(`${BASE}/api/payments/simulator/webhook`, { data: body, headers });
      const r2 = await sim.request.post(`${BASE}/api/payments/simulator/webhook`, { data: body, headers });
      assert.equal(r1.status(), 200);
      assert.equal((await r2.json()).duplicate, true);
      const bad = await sim.request.post(`${BASE}/api/payments/simulator/webhook`, {
        data: body.replace(/amount=[^&]+/, "amount=1.00"),
        headers,
      });
      assert.equal(bad.status(), 401);
      await sim.close();
    });

    await step("stock conflict: cart blocks checkout when stock drops", async () => {
      await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=light`);
      await page.click('.pdp-buy button[aria-label="Increase quantity"]:visible');
      await page.click('.pdp-buy button[aria-label="Increase quantity"]:visible');
      await page.click(".pdp-buy button:has-text('Add to cart'):visible");
      await setStock(browser, "RI-X1VI-PRT-LGT", 1);
      await page.goto(`${BASE}/cart`);
      await page.getByText("Only 1 left").waitFor();
      assert.equal(await page.locator(".summary button.btn-block[disabled]").count(), 1);
      await page.locator(".line").locator("button:has-text('Remove')").click();
      await setStock(browser, "RI-X1VI-PRT-LGT", 9);
    });

    await step("register interest for a colourway that isn't on sale yet", async () => {
      await page.goto(`${BASE}/shop/xperia-1-vi/prototype?colorway=red`);
      const panel = page.locator(".pdp-buy [data-v]:not([hidden])", { hasText: "Get one email when it’s available" });
      await panel.waitFor();
      await panel.locator('input[type="email"]').fill("fan@example.com");
      await panel.locator("button:has-text('Register interest')").click();
      await page.getByText("We’ll email you once").waitFor();
    });

    await step("admin lists the order with exact model and can mark it shipped", async () => {
      const actx = await browser.newContext({ httpCredentials: ADMIN });
      const a = await actx.newPage();
      const ref = new URL(orderUrl).pathname.split("/").pop();
      await a.goto(`${BASE}/admin`);
      await a.locator("tr", { hasText: ref }).getByText("3 × Sony Xperia 1 VI · Prototype Light").waitFor();
      await a.goto(`${BASE}/admin/orders/${ref}`);
      await a.fill("#tracking", "RR123456789MU");
      await a.click("text=Mark shipped and queue email");
      await a.getByText("Marked as shipped").waitFor();
      await a.goto(`${BASE}/admin/outbox`);
      await a.getByText(`Your Redstoneinvente order ${ref} has shipped`).waitFor();
      await a.getByText("Sending is off").waitFor();
      await a.goto(`${BASE}/admin/interest`);
      await a.locator("td", { hasText: "xperia-1-vi" }).first().waitFor();
      const csv = await a.request.get(`${BASE}/admin/interest/csv`);
      assert.match(await csv.text(), /fan@example.com/);
      await actx.close();
      const anon = await browser.newContext();
      const r = await anon.request.get(`${BASE}/admin`);
      assert.equal(r.status(), 401);
      await anon.close();
    });

    await step("printable PDFs download, with design previews", async () => {
      await page.goto(`${BASE}/printables`);
      for (const id of ["xperia-1-iv", "xperia-1-vi", "xperia-1-viii"]) {
        const link = page.locator(`#${id} a:has-text('Download PDF')`);
        await link.waitFor();
        const r = await page.request.fetch(`${BASE}${await link.getAttribute("href")}`, { method: "HEAD" });
        assert.equal(r.status(), 200, id);
        assert.match(r.headers()["content-type"], /pdf/);
        const imgs = page.locator(`#${id} .printable-designs img`);
        assert.ok((await imgs.count()) >= 2, `${id} previews`);
        const ok = await imgs.evaluateAll((els) => els.every((e) => e.complete && e.naturalWidth > 0) || "loading");
        if (ok !== true) await imgs.last().scrollIntoViewIfNeeded();
      }
      assert.equal(await page.locator("#xperia-1-v").count(), 0, "1 V printable is held back");
      const broken = await page.evaluate(async () => {
        const bad = [];
        for (const img of document.querySelectorAll(".printable-designs img")) {
          const r = await fetch(img.getAttribute("src"));
          if (!r.ok) bad.push(img.getAttribute("src"));
        }
        return bad;
      });
      assert.deepEqual(broken, []);
    });

    await step("keyboard: skip link first, focus visible", async () => {
      const d = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const p = await d.newPage();
      await p.goto(`${BASE}/`);
      await p.keyboard.press("Tab");
      assert.equal(await p.evaluate(() => document.activeElement?.textContent), "Skip to content");
      await p.keyboard.press("Tab");
      const outline = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
      assert.notEqual(outline, "none");
      await d.close();
    });

    await step("share image and sitemap respond", async () => {
      const og = await page.request.get(`${BASE}/shop/xperia-1-vi/prototype/opengraph-image`);
      assert.equal(og.status(), 200);
      assert.match(og.headers()["content-type"], /image\/png/);
      const sm = await page.request.get(`${BASE}/sitemap.xml`);
      assert.match(await sm.text(), /shop\/xperia-1-vi\/prototype/);
    });

    await step("no client-side errors", async () => {
      assert.deepEqual(errors, []);
    });
  } finally {
    await browser.close();
    console.log(`\n${passed} checks passed${process.exitCode ? ", with failures" : ""}.`);
  }
})().catch(() => (process.exitCode = 1));
