# Test cases and release verification

P0 cases block launch, and P1 cases cover important behavior. Use isolated fixtures and disposable database data.
| ID | Priority | Scenario | Expected |
|---|---|---|---|
| T01 | P0 | Guest admin page/API | Redirect/401 |
| T02 | P0 | Inactive or non-admin | 403 |
| T03 | P0 | Public catalogue | No drafts, archived or private costs |
| T04 | P1 | Search/filter/sort/page | Correct results, sold-out last |
| T05 | P0 | Publish unknown stock | Rejected |
| T06 | P0 | Sold-out or expired add | Rejected |
| T07 | P0 | Concurrent deductions of 4 from 5 | One succeeds; stock 1 |
| T08 | P0 | Retry same stock operation | No duplicate deduction |
| T09 | P0 | Combo component shortage | No partial deduction |
| T10 | P0 | Shared component demand | Aggregate demand validated |
| T11 | P0 | Product/category/store discounts | Product wins, no stacking |
| T12 | P0 | ₹500, 20% auto, 10% coupon | ₹360 subtotal |
| T13 | P0 | Expired/ineligible coupon | Rejected with explanation |
| T14 | P0 | Fixed coupon exceeds eligible value | Clamp; nonnegative total |
| T15 | P0 | Delivery minimum after coupon | Correct eligibility |
| T16 | P0 | Pickup | No fee/minimum |
| T17 | P0 | Unsupported village | Pickup only if enabled |
| T18 | P0 | Client changes price | Server recalculates |
| T19 | P0 | Price/stock changes before checkout | Review required |
| T20 | P0 | Missing phone/delivery address | Validation error |
| T21 | P0 | WhatsApp checkout | Encoded message; no order record or stock mutation |
| T22 | P1 | Return from WhatsApp or refresh | Pending draft recoverable in the tab, cart retained until sent confirmation, snapshot quantities removed once |
| T23 | P0 | Ordering disabled | Checkout blocked |
| T24 | P0 | Fifth image/invalid file/fake asset | Rejected |
| T25 | P1 | Upload finalize retry | No duplicate image |
| T26 | P0 | Guest payment QR | Denied |
| T27 | P1 | Image replace failure | Old image retained |
| T28 | P0 | Import duplicate/invalid SKU | Preview error, no silent duplicate |
| T29 | P0 | Import stock change | Audit movement |
| T30 | P1 | Export all statuses | Correct fields, safe formulas |
| T31 | P0 | Actual vs estimated revenue | Separate metrics |
| T32 | P1 | Unknown purchase cost | Not treated as zero |
| T33 | P1 | Telugu switch/message | Correct labels and encoding |
| T34 | P1 | 320, 375, 768, 1024, 1280, 1440, 1920 and 2560 px | No overflow, aligned containers, correct grid breakpoints and compact uncropped image frames |
| T35 | P1 | Keyboard and screen reader | Labels and focus |
| T36 | P0 | Direct DB access as guest | Private tables/columns denied |
| T37 | P0 | XSS/SQL injection/CSRF | Rejected or safely rendered |
| T38 | P0 | Logs and browser bundle | No secrets/customer data |
| T39 | P1 | Offer boundary in IST | Correct start/end behaviour |
| T40 | P1 | Slow network/upstream failure | Recoverable error/placeholder |
| T41 | P1 | Archive and restore | History preserved; restore draft |
| T42 | P0 | QR replacement and WhatsApp change | Authorized and audited |
| T43 | P1 | Category thumbnail and fallback | Uploaded image fits the tile. Clearing it restores the automatic product photo or placeholder. |
| T44 | P1 | Website sharing | The shared navbar keeps the emblem, wordmark and touch targets visible. Both languages, native share cancellation, clipboard fallback and unshareable coupons behave as expected. Post-send shares omit personal and order details. |
| T45 | P1 | Saved Google Sheet import | Current sheet previews through the CSV rules. Catalogue changes require confirmation. |
| T46 | P1 | Navbar search | Home, Shop, Categories and Cart open the same dialog. Shop results retain the query when the dialog reopens and have no inline search input. |
| T47 | P1 | Product and collection suggestions | After a 300 ms debounce, each group shows matching names and thumbnails. Superseded queries cancel. Product and collection selections open the right destination. Loading, empty and failure states keep full search available. |
| T48 | P1 | Responsive Shop filters | Verify the sidebar or bottom sheet at 320, 360, 375, 390, 430, 640, 768, 1023, 1024, 1280, 1440 and 1920 px. The 250 px desktop sidebar sits beside the product results and applies changes immediately. Its options scroll by wheel and keyboard with a hidden scrollbar and a stationary header. The mobile sheet shows one group at a time, preserves drafts across group switches, and discards them on dismissal or desktop resize. Applied filters survive refresh, preserve search and collection view, and reset pagination. |
| T49 | P1 | Photo-led product details | The gallery fills the mobile content width. Arrow keys update the photo indicator. Sharing is beside the title, and discount and price share a row at the existing type sizes. |
| T50 | P1 | Cart purchase panel | Quantity changes and removals immediately update item totals, savings and subtotal. Check coupon minimums and caps, rapid taps, stale responses and retry. Proceed to Checkout waits for a fresh validation. View price details reaches the full breakdown above the fixed panel. |
| T51 | P1 | Product cart actions | Adding a variant changes its card icon to a green checked cart and its details action to Go to Cart. The details selector edits the saved quantity up to the stock limit, removes the variant at zero, and survives reload. Switching variants keeps their quantities separate, and Go to Cart preserves the saved quantity. The card adds one unit per tap up to the stock limit. |

For admin Inventory, verify that `Unassigned` selects only products without a category. Check the mobile filter sheet and desktop category dropdown, then select `All categories` to restore the full list.

## Automated verification

- GitHub Actions checks lint, TypeScript, Vitest and the production build on Node.js 22. Vitest includes unit and TypeScript integration tests. `npm run test:integration` selects the integration directory.
- Run the standalone SQL checks for variant management, counted stock, product import, promotions, image registration and cleanup, private store access and website sharing against a disposable database initialized from the MVP baseline. See the [Supabase setup guide](../supabase/README.md).
- After building, run `npm run test:e2e` using Playwright Chromium. The mobile and desktop projects cover the eight T34 widths, category tiles, breadcrumbs, loading and offline recovery, cart, checkout, sharing and guest admin denial. A local fixture needs at least six active categories, a visible category image, and a published, priced product with an image. The sharing tests substitute browser share and clipboard methods. Include a device smoke test when releasing to verify the operating system share sheet.

## Verification record

The November 27, 2026 responsive storefront change passed the production build, typecheck, 112 unit and integration tests, and five focused Chromium tests. Lint reported one existing warning in a skill script. That run used a fixture for remote product imagery and checked the documented width matrix.

The documentation refresh reran the build, typecheck, all 112 Vitest tests, and three Chromium checks covering shared alignment, compact shop and product details, and checkout actions. These checks passed. Lint retained the same warning. The standalone database checks and production smoke tests were outside this local run.

On November 28, 2026, the cleanup, shared navbar and suggestion panel passed the production build, typecheck, 152 Vitest tests and 48 Chromium tests using a local catalogue fixture. The local search API returned thumbnails and matched English and Telugu terms. All six standalone SQL checks passed on disposable PostgreSQL during the cleanup. Lint reported the existing skill-script warning. Production verification remains a release step.

The unified Filters page passed the production build, typecheck, 153 Vitest tests and eight focused Chromium tests using a local catalogue fixture. The local products API also verified combined price, category, stock and discount filters. Lint retained the existing skill-script warning.

The photo-led detail page passed the production build, typecheck, 153 Vitest tests and six focused Chromium tests with a three-photo fixture. Visual checks covered the mobile and desktop layouts. Lint retained the existing skill-script warning.

The cart purchase panel passed the production build, typecheck, 153 Vitest tests and six focused Chromium tests. The browser checks covered quantity and coupon updates, the price details jump link, and placement above the mobile navigation. Lint retained the existing skill-script warning.

The responsive Shop filters passed the production build, typecheck, 155 Vitest tests and 14 focused Chromium tests using a local catalogue fixture. Additional browser checks verified product counts, recovery from empty results, navigation history, and opening a filtered product and adding it to Cart. Lint retained the existing skill-script warning.

The two-column mobile sheet and desktop grid fix passed the production build, typecheck and 18 focused Chromium tests using a local catalogue fixture. The checks covered the 250 px sidebar and 24 px gap, independent category scrolling, draft selections across groups, the active count, desktop updates to the product listing, search and the Cart purchase panel. A separate browser check verified that Add to Cart saved the selected variant and quantity. Vitest passed all 155 tests on rerun after a category thumbnail cleanup assertion failed on the first run. Lint retained the existing skill-script warning.

The desktop Shop title and scrollbar refinement passed the production build, typecheck, 155 Vitest tests and 10 focused Chromium tests with a local catalogue fixture. Wheel and keyboard checks reached the final filter option while the sidebar header stayed in place. Lint retained the existing skill-script warning.

The product cart actions passed the production build, typecheck, 157 Vitest tests and eight focused Chromium tests using a local catalogue fixture. The browser checks added products from cards and details, verified the checked icon and keyboard focus, reloaded details, followed Go to Cart, and removed the item to restore Add to Cart. Lint retained the existing skill-script warning.

The footer directions icon passed the production build, typecheck, 157 Vitest tests and four focused Chromium checks using a local fixture. The browser checks verified the white navigation arrow, accessible link name and configured Maps destination. Lint retained the existing skill-script warning.

Instant cart totals passed the production build, typecheck, 158 Vitest tests and six focused Chromium checks with local fixtures. The checks covered pricing before a delayed response, coupon eligibility and caps, rapid taps, stale responses, retry after network failure, stock limits and fresh checkout validation. Lint retained the existing skill-script warning.

Product-detail quantity edits passed the production build, typecheck, 159 Vitest tests and eight focused Chromium checks with local fixtures. The checks covered rapid taps, stock ceilings, reducing an unavailable variant, variant switching, persistence across refresh, zero-quantity removal, and the quantity and controls shown after navigating to Cart. Lint retained the existing skill-script warning.

## MVP baseline verification

Replayed the 23 development migrations in a PostgreSQL 17.12 reference database and applied the single MVP baseline with Supabase CLI 3.4.0 to a second empty database. Both used disposable local Auth fixtures. The schema comparison covered 19 tables, 3 views, 110 constraints, 63 indexes, 18 functions, 14 triggers and 37 policies. The only application object privilege difference was the explicit `service_role` grant for image cleanup. The second database also simulated broad platform default privileges for new objects to test that the baseline's explicit grants take precedence. No duplicate index definitions were found.

All seven SQL checks passed on the baseline. The baseline created one settings row with ordering disabled and no users or products. Loading the optional seed twice left 12 categories. Type generation returned identical schema types before and after consolidating table columns. The production build, typecheck, 159 Vitest tests, and eight Chromium smoke checks also passed with local app fixtures. Lint reported the existing skill-script warning.

The full Supabase stack and real Cloudinary uploads require separate verification. The local database advisors flag the existing filtered public website-share view for definer rights and the existing overlapping RLS policies for performance. The access checks passed. Review these findings separately from baseline cutover. Hosted schema equivalence remains unverified because the read-only CLI check required a Supabase access token.

## Release gate

Run the applicable pricing, delivery, combo, DB/RLS, API and browser tests on the release candidate. Verify active and inactive admin flows, keyboard and screen-reader behavior, other supported browsers, real image delivery and backup recovery. Record passed, failed and unrun checks and obtain owner acceptance before changing production settings. Local test results are evidence for the checked candidate, separate from production verification.
