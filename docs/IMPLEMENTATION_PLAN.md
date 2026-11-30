# Implementation and release plan

The following areas exist in the repository. Release gates apply separately to each target environment.

| Area | Implemented | Release verification |
|---|---|---|
| Foundation | Next.js, strict TypeScript, Tailwind, Zod, CI and automated test tooling | Lint, typecheck, tests and production build |
| Data and authentication | One Supabase MVP baseline for fresh installs, optional starter categories, manual admin provisioning, RLS and public projections | Compare hosted schema and migration history before cutover, and verify guest, inactive and active admin access |
| Admin navigation | Desktop sidebar and mobile bottom-sheet menu with active page and account actions | Verify mobile menu dismissal, short viewport scrolling, and switching to the desktop sidebar |
| Catalogue and media | Products and variants, uploaded category thumbnails with product-image and placeholder fallbacks, image registration, replacement, ordering and cleanup jobs | Owner verifies inventory, photos, thumbnail fallbacks and cleanup scheduling in the target environment |
| Product image editor | Four-image queue with file picker, drag and drop, scoped clipboard paste, previews, per-image progress, retry and cancel, primary selection and keyboard reorder controls | Verify the signed upload and final attachment on disposable staging, plus the native camera and gallery chooser on a phone |
| Product Gallery | Reusable assets, existing-link backfill, photo and folder selection, an admin-wide upload queue with browser recovery, searchable management, filename changes, and guarded deletion | Verify signed upload, queue recovery after navigation and connection loss, reuse, responsive dialogs and cleanup scheduling on staging |
| Cloudinary folders | Dynamic signed upload paths, stable public IDs, managed folder and display-name reconciliation, and read-only legacy migration preview | Verify the target folder mode, apply folder metadata migration, and exercise the existing cron against disposable uploads |
| Variant editor | Desktop table and dialog, mobile cards and bottom sheet, stock and price validation, confirmation before removal and immediate list updates | Verify add, edit and removal on a disposable catalogue, including expiry-tracked and combo products |
| Inventory and analytics | Manual audited adjustments, opening counts, optimistic count corrections, combo deductions, revenue and valuation | Disposable DB tests for concurrency and retries, owner reconciliation |
| Promotions | Automatic discounts, coupons with limits, price comparisons, scheduled announcements and one optional website-sharing coupon | Validate discount boundaries, coupon eligibility and public visibility |
| Storefront | Bilingual navigation, responsive grid, photo-led product details, search, a desktop filter sidebar and two-column mobile filter sheet, related products, information pages and website sharing | Mobile and desktop smoke tests, gallery and typography checks, filter layout, apply and dismissal checks, cart action state, share fallback checks and owner review of policy copy |
| Cart and checkout | Local cart with product-detail quantity edits, instant price previews, debounced server validation, a mobile purchase summary, unavailable item recovery, checkout quote revalidation, fulfillment choices, WhatsApp draft and browser-local confirmation | Test variant quantities, optimistic totals, coupon and stock reconciliation, stale responses, checkout gating, delivery, pending recovery and one-time cart updates |
| Gift packing | Admin product eligibility, per-pack settings and free-packing switch, partial quantities at checkout, bilingual WhatsApp details | Apply the reviewed migration on disposable staging and verify mixed carts, price changes, delivery thresholds and admin write access |
| Spreadsheets | CSV/XLSX upload or saved Google Sheet preview, explicit commit, SKU upsert and export | Verify draft import and safe retry against disposable data |
| JSON product import | Copyable AI prompt with current category names and examples for creating drafts and updating products by optional product SKU | Verify a rename matches by SKU, unknown SKUs are rejected, and rows without SKUs can create drafts |

## Release sequence

1. Validate the candidate build and review migrations against the intended environment.
2. Run relevant [automated tests and SQL checks](TEST_CASES.md) and record the results independently of owner acceptance.
3. Review real prices, stock, store contact details, policy copy, delivery fees, private QR, the ordering toggle and the canonical share URL. If a share promotion is selected, verify its conditions in both languages.
4. Obtain owner approval for production changes. Follow the [deployment runbook](DEPLOYMENT.md) and smoke-test the approved target.

The catalogue defaults to 20 products per page. Carts support up to 50 lines, and spreadsheets support up to 5,000 data rows. See [API design](API_DESIGN.md) for limits and the [business rules](BUSINESS_RULES.md) for ordering and inventory behavior.

See the [performance audit](PERFORMANCE_AUDIT.md) for the production-build benchmark, route coverage and follow-up environment checks.
