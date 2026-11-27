# Implementation plan
| Phase | Deliverables | Exit gate |
|---|---|---|
| 1 Foundation | Next.js, TS, Tailwind, shadcn, env validation, CI, test setup | Build/lint/typecheck |
| 2 Database/auth | 18-table migrations, seed, RLS, admin login | Guest denial and DB tests |
| 3 Catalogue admin | Categories, products, variants, publish/archive | Validated CRUD |
| 4 Images | Signed upload, crop/compress, primary/reorder, cleanup | Asset verification tests |
| 5 Inventory | Atomic stock RPC, history, expiry, combos | Concurrency/idempotency tests |
| 6 Pricing | Central pricing, discounts, coupons, scheduled announcements, comparisons | Pricing tests and public announcement visibility checks |
| 7 Storefront | Catalogue, search, filters, details | Responsive browsing |
| 8 Checkout | Local cart, delivery, WhatsApp, ordering toggle, browser-local send confirmation | Server revalidation, pending recovery, one-time cart update |
| 9 Bulk | Excel/CSV preview/commit, exports, bulk images | SKU and audit tests |
| 10 Analytics | Dashboard, actual/estimated revenue, valuation | No double counting |
| 11 QA | Telugu, accessibility, security, performance, E2E | Release gate |
| 12 Launch | Infrastructure, verified stock, UAT, smoke tests | Owner approval |
For each phase: inspect repo, plan, implement smallest complete feature, test, review diff, report actual results. Resolve technical proposals before Phase 1. No production changes without explicit authorization.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
