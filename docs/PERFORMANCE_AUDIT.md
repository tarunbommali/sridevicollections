# Performance audit

The baseline is commit `ff16343`. Both revisions ran as Next.js production builds on Windows with Node.js 26.13.1, Playwright 1.65.1 Chromium and a loopback Supabase HTTP fixture. The fixture had eight categories, 240 or 1,201 published products, two variants and two photos per product, and a mix of available and sold-out products. Seven categories lacked an uploaded thumbnail. Each fixture request included 28 ms of simulated upstream latency. Browser runs used a 1440 × 900 desktop viewport and a Pixel 5 profile with 150 ms latency, 1.6 Mb/s down, 0.72 Mb/s up and 4× CPU slowdown.

Times are individual lab observations in milliseconds. Browser timings end when the page loads and the relevant content is visible. Navigation can also trigger background requests. API timings include the HTTP response. Reads and upstream bytes count fixture HTTP responses, including auth where noted. Real Postgres execution plans, network latency, CDN transfer and production percentiles require a staging run. The configured Supabase project matches the deployment runbook, so the benchmark used only disposable loopback data.

## Ranked changes

1. **Home image and category fallback.** The desktop image uses pre-cropped WebP candidates that match the existing 4:3 slot. Mobile retains its dedicated artwork. Category links render with placeholders while a photo-only lookup fills missing thumbnails. That lookup chooses a published product photo from the category, favoring featured products and primary photos.
2. **Shop data reuse and complete results.** Reuse the public priced cards per category scope across search, filters, sort and page changes. Read published products and their active priced variants in stable batches, apply the existing pricing and stock rules, then fetch photos for the selected page. The search-suggestions cache now reads categories without a request-only dependency and reads past the API row cap.
3. **Admin reads and JavaScript.** Apply product name, product SKU and variant SKU matching before counting and paging. Embed the page’s variants and load editor images and categories in parallel after authorization. Branding fetches only product picker fields. Load import controls when the tab opens and skip speculative requests from shared admin navigation links. [PostgREST resource embedding](https://docs.postgrest.org/en/stable/references/api/resource_embedding.html)
4. **Admin API auth and cache freshness.** Admin page requests retain proxy cookie refresh and the active-admin guard. Route handlers verify the user and active profile themselves and can refresh their own cookies. Catalogue-affecting admin writes invalidate the public catalogue and delivery writes invalidate the public zone list. Import write attempts invalidate even if a later batch fails. Toggle-only settings requests skip the prior-state read used for WhatsApp number auditing.

## Storefront benchmark

| Scenario | Baseline | Candidate |
|---|---:|---:|
| Desktop hero resource at 1× | 1,402,192 B PNG | 53,410 B WebP |
| Desktop hero dimensions | 432 × 324 px | 432 × 324 px |
| Desktop home overall transfer | 1,777,677 B | 367,489 B |
| Desktop home cold elapsed / observed LCP | 1,009 / 780 ms | 735 / 540 ms |
| Desktop home cold upstream reads / bytes | 7 / 281,913 B | 3 / 25,368 B |
| Desktop home warm elapsed | 167 ms | 161 ms |
| Throttled mobile home elapsed / observed LCP | 2,815 / 1,900 ms | 2,866 / 1,924 ms |
| Throttled mobile hero resource | 60,364 B | 60,364 B |
| Throttled mobile warm shop elapsed | 1,358 ms | 2,006 ms |
| Shop cold elapsed / upstream bytes | 516 ms / 280,494 B | 469 ms / 211,949 B |
| Shop warm elapsed | 199 ms | 168 ms |
| Shop page 2 elapsed / upstream bytes | 506 ms / 280,492 B | 468 ms / 4,425 B |
| Shop category, in-stock and price sort elapsed / upstream bytes | 468 ms / 35,067 B | 456 ms / 30,366 B |
| Shop broad search and discount sort elapsed / upstream bytes | 402 ms / 280,490 B | 409 ms / 4,425 B |
| Product detail elapsed / upstream reads | 342 ms / 14 | 346 ms / 13 |
| Cart page elapsed | 150 ms | 114 ms |
| Checkout page elapsed | 201 ms | 190 ms |

The cold wide shop request still reads and prices every eligible variant. The savings on a new page or search term come from reusing that result and reading only page images. Discount and stock checks still run during server-side cart validation and checkout. With the same fixture cart, validation returned ₹102 with zero issues and the English and Telugu checkout APIs both returned a WhatsApp draft. No message was sent.

The single throttled shop sample was slower even though its upstream reads fell from two to zero. It provides a follow-up measurement for repeated staging tests.

At 1440 px, DPR 1, 2 and 3 selected the 448, 896 and 1320 px WebPs respectively. Each rendered at 432 × 324 px. The final desktop screenshot preserved the original left-aligned crop and linework. The mobile browser selected the original mobile WebP at 144 × 108 px.

A product-detail browser run at 320 px exposed page-wide overflow from visually hidden text in the recommendation carousel. Anchoring that text to its card kept it accessible and contained the horizontal scroll within the carousel. The benchmark timings precede that CSS correction.

### Catalogue at 1,201 products

| API scenario | Baseline | Candidate |
|---|---:|---:|
| First request, reported products | 500 | 1,201 |
| First request, elapsed / upstream reads / bytes | 435 ms / 6 / 739,698 B | 554 ms / 7 / 1,044,004 B |
| Repeat request, elapsed / upstream reads | 19 ms / 0 | 23 ms / 0 |
| Different page, elapsed / upstream reads / bytes | 118 ms / 5 / 738,583 B | 78 ms / 1 / 4,421 B |
| Broad search with discount sort, elapsed / upstream reads / bytes | 137 ms / 5 / 738,583 B | 99 ms / 1 / 4,421 B |
| Page 61 and exact search for an item beyond the old cap | Both empty | One result each |

On the 240-product fixture the first wide query reads 480 variant projections. On the 1,201-product fixture it reads 2,402 in batches of 500, 500 and 201 parent rows, then reads images for the selected 20 products. Individual CPU time for pricing, stock, filtering and sorting was unavailable. The higher large-catalogue cold time includes the previously omitted rows.

## Admin benchmark

| Scenario | Baseline | Candidate |
|---|---:|---:|
| Active admin sign-in elapsed | 442 ms | 532 ms |
| Dashboard first view | 264 ms | 291 ms |
| Inventory first view | 448 ms | 496 ms |
| Products first view / encoded JavaScript | 390 ms / 195,659 B | 528 ms / 178,140 B |
| Products repeat view | 363 ms | 376 ms |
| Products to Inventory link navigation / upstream reads | 532 ms / 20 | 549 ms / 14 |
| Product editor first view | 381 ms | 330 ms |
| Product creation page | 232 ms | 273 ms |
| Categories page | 258 ms | 317 ms |
| Offers page | 281 ms | 266 ms |
| Import tab first view | 385 ms | 257 ms |
| Settings page | 304 ms | 317 ms |
| Branding page / upstream bytes | 388 ms / 313,068 B | 406 ms / 34,442 B |
| Variant SKU search API / upstream reads | 268 ms / 6 | 135 ms / 3 |
| Product save API / upstream reads | 147 ms / 3 | 114 ms / 2 |
| Toggle-only settings save API / upstream reads | 186 ms / 4 | 125 ms / 2 |
| Draft product create API | 189 ms | 120 ms |
| Delivery / revenue / coupon / discount list APIs | 153 / 152 / 142 / 160 ms | 134 / 137 / 123 / 126 ms |
| CSV export / XLSX export / import template | 188 / 255 / 132 ms | 149 / 280 / 89 ms |

The old variant SKU search found 100 products in the 240-product fixture and returned an empty ninth page. The candidate found all 240 and returned 25 products on that page. A product name change was visible on the next public detail request. The counted-stock fixture save completed in 138 ms and the next public detail read showed stock changing from 12 to 7. That save used a fixture RPC and provides no database locking or idempotency evidence.

## Route coverage

| Surface | Browser and fixture coverage |
|---|---|
| Home and categories | `/`, `/shop?view=categories`, configured and automatic photos, placeholder links, mobile and desktop layout |
| Shop and search | `/shop`, paging, combined filters, search, price and discount sorts, `/api/v1/products`, `/api/v1/search-suggestions` |
| Product, cart and checkout | `/products/[slug]`, gallery and related products, add to cart, `/cart`, `/checkout`, cart validation and bilingual WhatsApp draft |
| Admin login and dashboard | `/admin/login`, active fixture login, dashboard metrics at `/admin`, guest 401 and protected-page redirect |
| Inventory | `/admin/inventory`, authenticated navigation and the counted-stock API against a fixture implementation |
| Products and images | `/admin/products`, search and paging API, `/admin/products/new`, `/admin/products/[id]/edit`, draft creation and product update. Cloudinary upload latency requires staging. |
| Categories and branding | `/admin/categories`, `/admin/branding` and the product and category pickers |
| Discounts, coupons and promotions | `/admin/offers` and the authenticated coupon and discount list APIs |
| Imports and exports | `/admin/products?tab=import`, download template, CSV and XLSX exports. Automated tests cover import parsing and preview. |
| Revenue, delivery and settings | Dashboard revenue totals, authenticated revenue and delivery list APIs, `/admin/settings` and a toggle-only settings save |

## Verification

- Production build and TypeScript passed. Lint completed with one existing warning in the local Unslop skill script. Vitest passed all 183 tests. The integration-only run passed all 44 tests.
- The full fixture browser run passed 64 of 68 cases. Both browser projects passed the responsive hero check and the product gallery and product breadcrumb checks. Two failures observed the existing 36 px language-control height against the 44 px expectation. A mobile cart-card test intermittently found the add button still disabled after load. Direct Chromium interaction and focused runs on both revisions added the item. A checkout breadcrumb test intermittently read a missing box during a streamed transition. The targeted baseline run reproduced that failure, and all three targeted scenarios passed on a freshly started candidate server.

## Remaining bottlenecks and release checks

- Inventory transfers the full summary for client-side filtering and refreshes it after stock changes. The cold shop scan, inventory refresh and dashboard totals are the next data-path candidates for production-like query plans.
- The offers product picker and the legacy unpaginated admin products endpoint still depend on upstream row limits. Product-detail recommendations and cold search suggestions still read catalogue data. Exports still walk the dataset and serialize the entire file.
- Real Supabase Auth refresh, inactive-admin and database role isolation, PostgREST embedding behavior, SQL stock atomicity, and hosted index plans require a disposable Supabase database. Docker’s daemon was unavailable and this checkout had no isolated Supabase credentials.
- A staging Cloudinary account and an isolated Google Sheet are needed for representative upload and remote import timings. The fixture has no CDN or Google Sheets calls. It also has no production data.
- Public data keeps the existing short revalidation windows for scheduled offers and expiry, and checkout reads current state. Open browser views and search responses can retain data for their existing client cache windows.

No migration, dependency update, push or deployment is part of this checkout.

## Changed areas

- `public/home-hero-desktop-*.webp`, the home hero, home and shop page entry points, and public catalogue and delivery data services
- Admin product service and editor, branding, navigation, import tab and settings service
- Admin catalogue, stock, offer, import and delivery mutation handlers, plus the admin session proxy matcher
- Browser and unit/integration regressions, the image guide and the implementation plan

## Paired follow-up

The follow-up rebuilt `ff16343` and the unchanged candidate and ran 12 pairs per route against the same 240-product fixture. Revision order alternated in each pair. Mobile Shop used the same Pixel 5 throttling profile above, with a prewarmed server route and a fresh browser context that loaded Home first. Admin runs used an authenticated browser context that loaded Dashboard before its first direct visit to Products or Inventory. The timing starts at document navigation and ends two animation frames after the grid has 20 product cards or the table has 25 rows with a visible first row. The p90 is the 11th value in each sorted set of 12.

| Route | Baseline median / p90 | Candidate median / p90 | Median fixture reads |
|---|---:|---:|---:|
| Throttled mobile Shop | 751 / 771 ms | 744 / 840 ms | 2 → 2 |
| Authenticated admin Products | 286 / 319 ms | 236 / 265 ms | 7 → 6 |
| Authenticated admin Inventory | 443 / 456 ms | 430 / 460 ms | 8 → 8 |

Mobile Shop's median was similar and its p90 rose by 69 ms. The repeat run did not reproduce the earlier two-second observation. In 11 of 12 runs per revision, the two fixture reads were for ancillary storefront data. The remaining pair included a cache refresh. Median first response was 151 ms on both revisions and median grid insertion was 696 → 689 ms. Products improved across both reported percentiles. Inventory still transferred about 204 KB from the fixture per request. Its median document load completed at 222 → 227 ms while the rows appeared at 423 → 410 ms, so document load alone understates the wait.

Six separate Chromium traces include `benchmark-content-in-dom` and `benchmark-content-visible` marks. The traced runs were excluded from the percentile calculations. The slower candidate mobile trace finished the Shop document 23 ms later and spent 73 ms more in recorded main-thread scripting before the grid marker. The interval from that marker through the next two frames also grew from 91 to 159 ms. Both traces made the same two ancillary fixture reads. This pair points to a browser-side tail worth checking on staging and leaves the specific cause open. Raw samples, traces and browser replay output are saved locally in `test-results/performance-followup/`.

### Browser failure replay

The same assertions ran three times on each revision in mobile Chromium, with one single-variant fixture product available for the cart scenario. Each revision passed six of nine cases. The 36 px language control failed the 44 px expectation in all three runs on both revisions. The cart-card and checkout-breadcrumb scenarios each passed all three times on both revisions. The earlier intermittent failures did not reproduce in this replay.

### Isolated Supabase release check

The configured Supabase URL matches a deployment-runbook project, and neither Docker nor an independently configured staging target was available. The real checks remain open. On disposable Supabase, verify that an expired access token with a valid refresh token renews cookies through both an admin page and an API. Verify revoked refresh and guest access, then check that an inactive admin and a signed-in non-admin are denied private rows and stock writes. For a counted-stock race, submit two distinct operations against the same expected quantity. Verify that one succeeds, one conflicts, and exactly one movement is recorded. Replay the successful operation ID and verify that the movement count stays at one. [Private-store SQL check](../tests/integration/private-store-access.sql) · [Counted-stock SQL check](../tests/integration/counted-stock.sql)

The application and migrations were untouched in this follow-up. No deployment or remote database writes were performed.
