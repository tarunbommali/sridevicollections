# Implementation and release plan

The following areas exist in the repository. Release gates apply separately to each target environment.

| Area | Implemented | Release verification |
|---|---|---|
| Foundation | Next.js, strict TypeScript, Tailwind, Zod, CI and automated test tooling | Lint, typecheck, tests and production build |
| Data and authentication | Supabase migrations, seeds, manual admin provisioning, RLS and public projections | Check target migration history and verify guest, inactive and active admin access |
| Catalogue and media | Products and variants, category editing and thumbnail defaults, image registration, replacement, ordering and cleanup jobs | Owner verifies inventory, photos and cleanup scheduling in the target environment |
| Inventory and analytics | Manual audited adjustments, opening counts, optimistic count corrections, combo deductions, revenue and valuation | Disposable DB tests for concurrency and retries, owner reconciliation |
| Promotions | Automatic discounts, coupons with limits, price comparisons, scheduled announcements and one optional website-sharing coupon | Validate discount boundaries, coupon eligibility and public visibility |
| Storefront | Bilingual navigation, responsive grid and detail layout, search, gallery, related products, information pages and website sharing | Mobile and desktop smoke tests, share fallback checks and owner review of policy copy |
| Cart and checkout | Local cart, short validation-preview reuse, unavailable item recovery, quote revalidation, fulfillment choices, WhatsApp draft and browser-local confirmation | Test revalidation, delivery, pending recovery and one-time cart updates |
| Spreadsheets | CSV/XLSX preview, explicit commit, SKU upsert and export | Verify draft import and safe retry against disposable data |

## Release sequence

1. Validate the candidate build and review migrations against the intended environment.
2. Run relevant [automated tests and SQL checks](TEST_CASES.md) and record the results independently of owner acceptance.
3. Review real prices, stock, store contact details, policy copy, delivery fees, private QR and the ordering toggle.
4. Obtain owner approval for production changes. Follow the [deployment runbook](DEPLOYMENT.md) and smoke-test the approved target.

The catalogue defaults to 20 products per page. Carts support up to 50 lines, and spreadsheets support up to 5,000 data rows. See [API design](API_DESIGN.md) for limits and the [business rules](BUSINESS_RULES.md) for ordering and inventory behavior.
