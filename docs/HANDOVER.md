# Redstoneinvente — handover

## What’s built

- **Storefront:** home, shop by model, model pages, product page (exact-fit box, colourway in the URL, gallery, coverage, contents, shipping and install summaries), cart, guest checkout, order confirmation with retry, free printables, installation, support/compatibility, about, policies, share images, sitemap.
- **Commerce core:** server-side quote (price, stock, shipping, tax recomputed on the server), stock reservation while the shopper is on the payment page (60 min, then released), Peach Payments Hosted Checkout V2, signed result verification, idempotent result handling (redirect + webhook + retries apply once), failed/cancelled/expired payments with retry, late-payment and double-payment detection, amount mismatch detection.
- **Admin** (`/admin`, HTTP Basic auth): open orders with exact model, pick list, mark shipped with tracking, stock editing, interest counts + CSV, email outbox, launch checklist.

## Safety model (why nothing can be sold by accident)

`DEPLOY_ENV` defaults to **production** when unset. In production:

- A variant is sold only if `purchase: "available"`, `fitVerified`, `productionApproved`, a **confirmed** price, at least one image, and stock > 0.
- Shipping rates are offered only when `confirmed: true` with real amounts.
- Unconfirmed (“draft”) facts and policies are hidden.
- `PAYMENTS_MODE` can only be `peach-live` or is forced to `disabled`; the simulator returns 404. `PAYPAL_MODE` can only be `live` or is forced to `disabled`.
- Checkout stays closed until every required launch check passes (`/admin/launch` or `npm run check:launch`).
- Emails are only sent when `EMAIL_SENDING_ENABLED=true`. Otherwise they queue in `/admin/outbox`.

## Inputs still needed for launch

1. **Product artwork and photos** for each variant. None were available in this session; the site shows labelled outline illustrations until you add them. Wanted: full rear on the phone, camera-module close-up, edge/material close-up, flat artwork.
2. **Verified physical fit** per variant (Xperia 1 VI Prototype Light/Dark/Red; Shutter when ready).
3. **Production approval** of each variant.
4. **Final prices** in MUR.
5. **Confirmed product facts:** coverage, package contents, material/finish/thickness/adhesive (only what you can substantiate), case compatibility.
6. **Measured packed weights** per SKU (or per shipping tier) if you use weight-based rates.
7. **Shipping:** carriers, rates for Mauritius and each international destination, delivery estimates, tracked or not.
8. **Returns policy**, and confirmation of the draft shipping, privacy and terms text.
9. **Tax:** whether you are VAT-registered (set `store.tax`).
10. **Installation steps** confirmed against the real product.
11. **Printables:** the Xperia 1 IV, 1 VI and 1 VIII PDFs are live. The “Xperia 1 V” file is held back: its pages are labelled “Xperia 1 VI” inside (see below). Any cutting/applying steps you want added to the printing instructions.
12. **Peach Payments merchant account** (Mauritius): sandbox and live credentials; webhook signing enabled; your domain allow-listed.
13. **Contact email**, optional Reddit post link (`COMMUNITY_URL`), **public domain** (`SITE_URL`), email provider (Resend) with a verified sending domain.
14. **Hosting** with a persistent disk.

## Everyday tasks

### Update price or launch a variant
Edit the variant in `src/config/catalog.ts`:
```ts
price: confirmed(125000),     // MUR 1,250.00 (minor units)
purchase: "available",
fitVerified: true,
productionApproved: true,
images: [{ src: "/products/xperia-1-vi/prototype-dark/rear.jpg", alt: "…", kind: "photo", width: 1600, height: 2000 }],
```
Redeploy. Then set stock in `/admin/stock`.

### Update stock
`/admin/stock` → enter units on hand → Save. “Held” units are in shoppers’ active checkouts and come back automatically.

### Add artwork / images
Put files under `public/products/<device>/<design>-<colourway>/`, add them to the variant’s `images` (first image is the hero). Use `kind: "render"` for renders, which are labelled as renders. Images in `public/` are public: never put private files there.

### Confirm product copy
Change `draft(...)` to `confirmed(...)` in `catalog.ts` (`productFacts`) and `store.ts` (policies, install guide, FAQ). Drafts are visible only in local/staging, marked “draft”.

### Add a device model
1. Add its id to `DeviceId` and an entry to `devices` in `catalog.ts`.
2. Add its outline to `GEOMETRY` in `src/components/device-art.tsx` (copy the numbers from the line-drawing SVG).
3. Add variants when a physical skin exists. Without variants, the model page offers interest registration.
4. Printables: drop the PDF at the path in `printable.file` and list its designs in `printable.designs` (name + preview image). The download appears automatically once the file exists.

### Add or replace a printable PDF
1. Copy the PDF to `public/printables/<device-id>.pdf`.
2. Make one preview per design page (about 360 px tall is plenty), e.g. with poppler and any image tool:
   `pdftoppm -r 150 -png -f 2 public/printables/xperia-1-iv.pdf /tmp/iv`, crop to the phone, save as WebP in `public/printables/previews/`.
3. Update `designs` in `catalog.ts` in page order. Printing steps (`PRINT_STEPS`) describe the calibration page; edit them if a file is laid out differently.

**Held back: `Xperia_1_V_Kyocera_A4_1.pdf`.** The outlines measure about 72 × 165 mm (close to the Xperia 1 V), but the page titles embedded in the file read “Xperia 1 VI – Detailed Light/Dark, Simplified Light/Dark”. Those titles don’t render in every PDF viewer, so some printers would show them and some wouldn’t. Re-export with the right titles, confirm it fits the 1 V, then add it as above with `printable` on the `xperia-1-v` device.

### Configure shipping
`src/config/shipping.ts`: enable a zone, list its countries, set each rate’s `amount` (flat) or `bands` (weight-based, needs measured `packedWeightGrams`), `estimate: confirmed("…")`, `confirmed: true`.
Planning estimates you gave (100–150 g per 50 bare skins with liners; roughly 400–500 g per 50 carded and sleeved skins in one parcel) are **not** used in calculations. Weigh one packed order per SKU and enter that.

### Fulfil an order
`/admin` lists paid orders with the exact phone model. Open one, pick by model + design + colourway (SKU), pack, then “Mark shipped” with the tracking number. A shipping email is queued and sent if sending is enabled.
Statuses to watch: **Needs review** (provider flagged, amount mismatch, or a second payment: refund in Peach), **Paid — stock conflict** (paid after stock ran out: restock or refund).

## Payments: Peach Payments

Why Peach: it has a Mauritius entity, supports MUR, and offers a hosted checkout with a sandbox. Stripe’s published country list (46 countries) did not show Mauritius in what I could verify, and MUR is not among PayPal’s 24 REST currencies. MIPS is a local alternative with a hosted payment zone, if Peach onboarding doesn’t work out (the provider interface in `src/lib/payments/types.ts` is where it would plug in).

Integration (from developer.peachpayments.com docs, read through search because the docs host was blocked from this environment):
OAuth token → `POST /v2/checkout` → redirect to `redirectUrl` → signed POST to `/api/payments/peach/return` and signed webhook to `/api/payments/peach/webhook` (HMAC-SHA256 over sorted key+value pairs).

**Not yet exercised against Peach** (no credentials). Before going live:
1. In Peach’s sandbox dashboard: copy entity ID, secret token, client ID/secret, merchant ID; enable webhook signing; allow-list your staging domain; set the webhook URL `https://<staging>/api/payments/peach/webhook`.
2. Deploy staging with `DEPLOY_ENV=staging`, `PAYMENTS_MODE=peach-sandbox` and the credentials.
3. Place a sandbox order: a successful payment, a declined card, and a cancelled payment. Confirm each order status in `/admin`, stock movement, and that the webhook arrives (check server logs for “invalid signature”). If Peach signs different fields or uses a different payload shape, adjust `src/lib/payments/peach.ts` / `common.ts`.
4. Set `PEACH_SANDBOX_VERIFIED=true` in production, add live credentials, `PAYMENTS_MODE=peach-live`.

## Serverless store: PayPal payment links (current plan, Dec 2026)

The owner chose to run the store for free, without a server: the whole site is static files on GitHub Pages, and each skin is bought through its own PayPal payment link. Built with `scripts/build-preview.sh` (sets `NEXT_PUBLIC_STORE_MODE=paypal-links`).

- **Buying:** the product page shows a "Ship to" picker with what to expect for shipping, a "My phone is a …" tick box, and **Buy with PayPal**, which opens that SKU's link from `src/config/paypal-links.ts`. A SKU without a link shows "Checkout opens soon". There is no cart: one skin per purchase.
- **Price, stock, orders:** held by PayPal (prices can't be changed from the browser). On the site every sellable SKU shows as in stock unless listed in `soldOut` in the same file.
- **Shipping:** every order ships tracked, with a different courier depending on the destination. PayPal adds shipping for the buyer's address from the shipping rates set in the PayPal Business account (Settings → Shipping, by country or region), so the buyer sees the full total before paying. `src/config/shipping.ts` mirrors those rates for the on-site estimate; set each zone's `carrier`, `amount` and `confirmed: true` once the rates are final. Live per-courier quotes (DHL, FedEx and so on) would need a small server function and courier API accounts; that's a possible later upgrade.
- **Shipping rates (Dec 2026):** built from Mauritius Post's published tariffs in `src/config/carriers.ts` (registered mail, which is tracked, and EMS), converted at Rs 47 = US$1 and rounded up to the next 50 cents, per weight band and destination zone. They stay `confirmed: false` (shown as "draft" in the preview, never charged in production) until a packed order is weighed and the owner confirms; then enter the same amounts in PayPal (Settings → Shipping). DHL, FedEx and Aramex publish no Mauritius-origin price lists (Aramex's calculator refuses automated requests): add their quotes to `carriers.ts` when available.
- **"Notify me" and model requests:** open an email to r.support@redstoneinvente.com (no server to store sign-ups).
- **Links:** `scripts/paypal-links.ts` creates or updates one PayPal payment link per sellable SKU (matched by `product_id` = SKU, so re-running after a price change updates the same links) and writes `src/config/paypal-links.json`. Each link: the SKU's price, quantity 1–10, delivery address collected, shipping `PREFERENCE/PROFILE` (PayPal's account shipping settings), return to `/thanks/`.
  - Sandbox (12 links created Dec 2026): `node --experimental-strip-types scripts/paypal-links.ts` with `PAYPAL_CLIENT_ID`/`PAYPAL_CLIENT_SECRET` set. `--dry-run` prints what it would send.
  - Live: same with `--live` and `PAYPAL_LIVE_CONFIRM=yes`, using the live app's keys. Only with the owner's go-ahead. Then rebuild and republish the site.
  - In the Claude cloud environment the sandbox keys are a network secret on `api-m.sandbox.paypal.com`; run with `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt PAYPAL_API_URL=https://api.sandbox.paypal.com` (the proxy adds the keys to every call on `api-m`, which PayPal only accepts for sign-in).
- **After a sale:** the order is in PayPal (Activity). Ship it tracked and add the tracking number to the PayPal transaction; the thank-you page tells buyers they'll get tracking details.
- The server version (cart, checkout, admin, Peach/PayPal Orders) is still in the code and works with `npm run dev`; nothing in it was removed.

## Payments: PayPal Checkout (server version)

Offered next to the card method; the shopper picks one at checkout (the choice only appears when both are on). Either method alone can also run checkout. The store prices in USD, which PayPal accepts; PayPal is hidden automatically if the store currency is one PayPal doesn't take (for example MUR).

Integration (`src/lib/payments/paypal.ts`, PayPal Orders v2, redirect flow, no PayPal script on our pages):
OAuth client-credentials token → `POST /v2/checkout/orders` (intent CAPTURE, amount and `custom_id` from our server-side order) → redirect to PayPal's `payer-action` link → PayPal sends the shopper to `/api/payments/paypal/return?token=<order id>` → we capture the order with our credentials and read the result from PayPal's answer (nothing in the URL is trusted) → webhooks to `/api/payments/paypal/webhook` are checked with PayPal's verify-webhook-signature API, and `CHECKOUT.ORDER.APPROVED` is captured even if the shopper never came back. Return and webhook for the same capture apply once. Amount mismatches go to review, as with Peach.

**Not yet exercised against PayPal** (no sandbox credentials here; it is covered by unit tests with a mocked PayPal API). Before going live:
1. On developer.paypal.com create a sandbox app; copy its client ID and secret. Add a webhook for `https://<staging>/api/payments/paypal/webhook` with the events `CHECKOUT.ORDER.APPROVED`, `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.PENDING`, `PAYMENT.CAPTURE.DENIED`, `PAYMENT.CAPTURE.DECLINED`, `PAYMENT.CAPTURE.REFUNDED`; copy its webhook ID.
2. Deploy staging with `DEPLOY_ENV=staging`, `PAYPAL_MODE=sandbox`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`.
3. With a sandbox buyer account: pay an order, cancel one on PayPal's page, and close the tab after approving one (the webhook should still capture it). Check each in `/admin` and the server logs.
4. In production set `PAYPAL_SANDBOX_VERIFIED=true`, the live app's credentials and webhook ID, and `PAYPAL_MODE=live`. The launch checklist lists the PayPal checks once `PAYPAL_MODE=live`.

Refunds are made in the PayPal dashboard; the order note says so.

## Review preview (GitHub Pages)

`scripts/build-preview.sh [/base-path] [out-dir]` builds a static, read-only copy of the store in test mode (test prices, dev stock, draft copy, a banner saying it's a preview). It runs the store locally, saves every public page as HTML, and copies the assets. GitHub Pages can't run the server, so in the preview the cart shows a notice instead of totals, checkout and admin are absent, and sign-ups show a notice. It is marked noindex and robots-disallowed.

To update the hosted preview: run the script, copy `preview-out/` into the preview repository, commit and push. Pages republishes in a minute or two.

## Models on sale and the 1 V artwork

On sale: Xperia 1 IV, 1 V, 1 VI and 1 VIII (`IN_STOCK_MODELS`). Prototype USD 9.99, Prototype Glow USD 14.99. 1 VII and other Xperia models are listed under "Currently unsupported" on the shop page (`src/config/unsupported.ts`), each with a Request button.

The 1 V artwork comes from `Xperia_1_V_Kyocera_A4_1.pdf`. Its page labels still read "Xperia 1 VI" (copied from the 1 VI file); the artwork itself is the 1 V's (different outline and camera cutout). It is served as `public/printables/xperia-1-v.pdf`; re-export it with corrected labels when convenient.

## Product images and the colourway switch

The Prototype Light and Dark images are the flat artwork from the 1 VI printable (Detailed pages), labelled “Artwork” on the site. Replace them with photos when you have them (`kind: "photo"`). Red has no artwork yet, so it shows an illustration.

On the product page every colourway is rendered up front; the Light/Dark switch shows one and keeps `?colorway=` in the URL. Any other colourway appears as a chip under “Also in”.

## Deploy

Any Node 22 host with a persistent disk (a VPS, Fly.io or Railway with a volume, or Render with a disk). Not serverless: SQLite needs a disk.

```bash
docker build -t redstoneinvente .
docker run -p 3000:3000 -v redstone-data:/data --env-file .env.production redstoneinvente
```
or `npm ci && npm run build && npm start` with the env vars set. Put HTTPS in front. Back up `/data/store.db` daily (e.g. `sqlite3 store.db ".backup backup.db"`).

### Environment variables
See `.env.example`. Required in production: `SITE_URL` (https), `DATABASE_PATH`, at least one live payment method (`PAYMENTS_MODE=peach-live` with the five `PEACH_*` credentials and `PEACH_SANDBOX_VERIFIED=true`, and/or `PAYPAL_MODE=live` with `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` and `PAYPAL_SANDBOX_VERIFIED=true`), `CONTACT_EMAIL`, `ADMIN_PASSWORD` (12+ chars). For email: `EMAIL_SENDING_ENABLED=true`, `RESEND_API_KEY`, `EMAIL_FROM`.

### Development fixtures (never active in production)
- Payment simulator (`src/lib/payments/simulator.ts`, `/dev/pay/[tx]`).
- `TEST_MODE_PRICE_MINOR` (MUR 990) and each rate’s `testAmount`.
- `scripts/seed-dev.ts` test stock (refuses to run unless DEPLOY_ENV is local/staging).

## Design notes

- Research (through search; direct fetches were blocked here, and Sony’s domains refuse automated access). dbrand: device first, design in the URL, plain statements of what a skin covers and how it works with cases. Bellroy: a consistent set of close-ups, each captioned with the detail it shows. Sony product pages (from familiarity, not re-checked): restraint, one idea per section, hardware shown large.
- The visual system: warm off-white, near-black ink, a stone “stage” for product imagery, Redstone red only for the brand mark, focus and the Xperia’s red-marked detail. Geist type. The Xperia outlines are your own drawings from XperiVerdict, so camera geometry is accurate per generation.

## December 2026 redesign: renders, Glow edition, USD

- **Look:** dark, product-first design system in `src/app/globals.css`. Product cards (`product-card.tsx`), model filter chips on /shop, scroll reveals (`reveal.tsx`).
- **Renders:** `PhoneRender` (client) draws an SVG phone, lays the real artwork from the printable PDFs over it as a skin, adds gloss, and tilts with the pointer. Every image is labelled as a render.
  - Regenerate the skin layers with `python3 scripts/make-skins.py` (needs Pillow and `pdftoppm`; about 45 s). It writes `public/renders/<model>/*.webp` and `src/config/render-data.json`.
- **Glow in the dark (special edition finish of Prototype):** the Prototype light artwork with its white LED strips in glow-in-the-dark material. It is a finish on the Prototype product page (`?colorway=glow`), shown as its own tile with a "Lights off" preview, and as a separate "Prototype Glow" card in the shop. One SKU per model (`RI-<model>-PRT-GLW`) at a confirmed $14.99, switched on for every model (owner, Dec 2026). `make-skins.py` finds the strips as the thick pure-white shapes in the PDF artwork. The glow is an illustration; real glow depends on light exposure.
  - 1 V and 1 VII have no Prototype artwork yet: they show an outline drawing, and production still refuses to sell them because a sellable variant needs images. Test mode sells them.
- **In stock:** Xperia 1 IV, 1 VI and 1 VIII (`IN_STOCK_MODELS` in `src/config/catalog.ts`).
  - For those models, purchase is open and fit and production are marked verified, on the strength of "in stock". Confirm this is true before going live.
  - 1 V and 1 VII Glow show "Coming soon" with an interest form.
- **Currency:** USD (`store.currency`). Check that your Peach Payments account settles USD before going live; this is unverified.
- **Still to decide:**
  - Prototype has no confirmed price, so it is not sellable in production. Test mode shows a $12.99 placeholder. Set the price in the catalogue or admin.
  - Xperia 1 VI Red has no artwork. It shows as "Coming soon".
  - Xperia 1 VIII camera island: the artwork's square block is cut out and the renders draw a raised square island there (about 2.8 mm), with three lenses: two on top, one below, per launch coverage (May 2026). The flash isn't drawn because its position isn't confirmed. Check the lens layout against a real phone.
  - `public/products/xperia-1-vi/*` (the old flat images) is now unused and can be removed.
- **Phone colours in renders:** `PHONE_COLORS` in `src/config/catalog.ts` lists each model's official colours (names from Sony; the hex values are approximations). Renders draw the frame, side thickness, back glass and camera surround in the phone's colour. The product page has a "Your phone" picker, saved per model in the browser. It is a preview only; orders don't record it. Real product photos are not used: free-licence back photos of these phones don't exist, and Sony's images need permission.
