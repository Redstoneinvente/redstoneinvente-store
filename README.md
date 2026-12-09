# Redstoneinvente storefront

Precision-cut vinyl skins for Sony Xperia. Next.js 16 (App Router) + TypeScript, SQLite (Node’s built-in driver), Peach Payments Hosted Checkout.

**Operating guide, launch checklist and inputs still needed: [docs/HANDOVER.md](docs/HANDOVER.md).**

## Run locally

Requires Node 22.13+.

```bash
npm install
cp .env.example .env.local          # DEPLOY_ENV=local, PAYMENTS_MODE=simulator
# set ADMIN_PASSWORD (12+ chars) in .env.local
DEPLOY_ENV=local node --experimental-strip-types scripts/seed-dev.ts   # test stock (dev fixture)
npm run dev                          # http://localhost:3000, admin at /admin
```

In local/staging a yellow bar marks the store as a test store. Test prices (MUR 990), test shipping and draft copy (marked “draft”) are shown so the whole flow can be exercised; the payment simulator at `/dev/pay/…` stands in for Peach.

## Checks

```bash
npm run typecheck      # next typegen + tsc
npm test               # unit tests: pricing, stock, payments, idempotency, production guards
npm run build
node tests/e2e.cjs     # browser flow against a running local store (needs dev stock + simulator)
npm run check:launch   # launch checklist for the current environment variables
```

## Project map

| Path | What |
| --- | --- |
| `src/config/catalog.ts` | Devices, designs, colourways, SKUs, prices, images, verification flags |
| `src/config/shipping.ts` | Zones, destination countries, rates, weight bands |
| `src/config/store.ts` | Contact, tax, policies, install guide, FAQ, story |
| `src/lib/` | Quote, inventory, orders, payments (Peach + simulator), email outbox, launch gate |
| `src/app/` | Pages, server actions, payment return/webhook routes, admin |
| `src/components/device-art.tsx` | Xperia rear outlines (from XperiVerdict line drawings) |
| `public/printables/`, `public/products/` | Printable PDFs and product images go here |

Private business files (cost tracker etc.) must never go in `public/` or `src/`; `.gitignore` excludes `private/` and `*cost*tracker*`.
