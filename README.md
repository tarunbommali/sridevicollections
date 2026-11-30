# Sridevi Collections

An English and Telugu storefront for Sridevi Collections in Govindapuram, Srikakulam, with a private inventory and catalogue portal. Customers browse products and prepare an order request to send themselves on WhatsApp. The store confirms the order there.

## What’s implemented

- Responsive home, shop, product details, cart, checkout and store information pages. A shared 1280 px container aligns desktop content. The catalogue uses two, three or four columns, with compact square product cards and a 520 px maximum desktop gallery.
- Shared navbar search across Home, Shop, Categories and Cart with product and collection thumbnails. Shop applies sidebar filters immediately from 1024 px and lets customers review drafts in a two-column bottom sheet on smaller screens. Applied filters are saved in the Shop URL. The storefront also offers variants, localized browsing, product sharing, and related products.
- Bilingual website sharing from the navbar and manual WhatsApp confirmation. Admins can select an active public promotion in Offers. `NEXT_PUBLIC_STOREFRONT_URL` sets the canonical production link used in shares.
- Browser-local cart and send confirmation. Product cards show a checked cart icon and product details offer Go to Cart when the selected variant is in the cart. The server revalidates prices, stock, coupons and delivery when preparing the WhatsApp draft. Inventory changes are handled by admins.
- Admin tools for products, category thumbnails, stock, promotions, coupons, delivery zones, private payment QR, spreadsheet imports and exports, and revenue. Products can preview an uploaded CSV or XLSX or fetch a saved Google Sheet before confirming an import.

- Admin Products includes spreadsheet and JSON imports and a Product Gallery for uploading and linking photos. See [image management](docs/IMAGE_MANAGEMENT.md).

The repository contains the implemented application. Release readiness depends on the configured environment, verified stock, current store details and owner acceptance. See the [deployment runbook](docs/DEPLOYMENT.md) for recorded rollout history and release steps.

## Stack

Next.js 16 App Router, React 19, strict TypeScript, Tailwind CSS 4, Supabase PostgreSQL and Auth, and Cloudinary signed uploads. Zod validates requests. ExcelJS and PapaParse handle spreadsheets. Vitest and Playwright cover application behavior, and GitHub Actions verifies changes.

## Local development

1. Install Node.js 22 and Git. Run `npm ci`.
2. Copy [`.env.example`](.env.example) to `.env.local`. Set `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for development. Set `NEXT_PUBLIC_STOREFRONT_URL` to the approved public share URL. Image management uses the `CLOUDINARY_*` credentials. The image cleanup worker requires `CRON_SECRET` and the server-only `SUPABASE_SERVICE_ROLE_KEY`.
3. Start a fresh development database from the [MVP baseline](supabase/migrations/20261128041155_mvp_baseline.sql) and provision an active admin using the [Supabase setup guide](supabase/README.md).
4. Run `npm run dev`. Open `http://localhost:3000` for the storefront or `http://localhost:3000/admin/login` for the admin portal.

[Storefront defaults](src/config/storefront.ts) define the fallback address and optional verified Maps links. The displayed address uses the store settings when available. [Global theme and layout tokens](src/app/globals.css) control the shared palette, typography and responsive containers.

## Verification

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```

`npm run typecheck` generates Next.js declarations before running TypeScript, so it works on a fresh checkout after installing dependencies.

Playwright uses an available local server on port 3000 or starts the built app. Point `NEXT_PUBLIC_APP_URL` at the local test server. Use a development database with at least six active categories, a visible category thumbnail and a published, priced product with an image to cover the catalogue, category grid and detail layouts. Standalone SQL checks use a disposable database. See [test cases and release gates](docs/TEST_CASES.md).

## Documentation

| Topic | Reference |
|---|---|
| Product scope and rules | [Product requirements](docs/PRD.md), [Business rules](docs/BUSINESS_RULES.md) |
| Storefront and admin experience | [UI and UX specification](docs/UI_UX_SPECIFICATION.md) |
| Architecture and source map | [System design](docs/SYSTEM_DESIGN.md), [Project structure](docs/PROJECT_STRUCTURE.md) |
| Contracts and data | [API design](docs/API_DESIGN.md), [Database design](docs/DATABASE_DESIGN.md), [Image management](docs/IMAGE_MANAGEMENT.md) |
| Release and operations | [Implementation plan](docs/IMPLEMENTATION_PLAN.md), [Security](docs/SECURITY.md), [Test cases](docs/TEST_CASES.md), [Deployment](docs/DEPLOYMENT.md), [Supabase setup](supabase/README.md) |
