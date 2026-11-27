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
| T34 | P1 | 320, 375, 768, 1024, 1280, 1440, 1920 and 2560 px | No overflow, aligned containers, correct grid/sidebar breakpoints and compact uncropped image frames |
| T35 | P1 | Keyboard and screen reader | Labels and focus |
| T36 | P0 | Direct DB access as guest | Private tables/columns denied |
| T37 | P0 | XSS/SQL injection/CSRF | Rejected or safely rendered |
| T38 | P0 | Logs and browser bundle | No secrets/customer data |
| T39 | P1 | Offer boundary in IST | Correct start/end behaviour |
| T40 | P1 | Slow network/upstream failure | Recoverable error/placeholder |
| T41 | P1 | Archive and restore | History preserved; restore draft |
| T42 | P0 | QR replacement and WhatsApp change | Authorized and audited |

## Automated verification

- GitHub Actions checks lint, TypeScript, Vitest and the production build on Node.js 22. Vitest includes unit and TypeScript integration tests. `npm run test:integration` selects the integration directory.
- Run the standalone SQL checks for variant management, counted stock, product import and promotions against a disposable schema. See the [Supabase setup guide](../supabase/README.md).
- After building, run `npm run test:e2e` using Playwright Chromium. The config covers mobile and desktop Chromium projects. The responsive tests cover the eight T34 widths. The catalogue and detail layout test needs a published product and stubs the remote image request to verify fitting. Other tests cover loading and offline recovery, cart access, navigation, checkout actions, and guest admin denial.

## Verification record

The November 27, 2026 responsive storefront change passed the production build, typecheck, 112 unit and integration tests, and five focused Chromium tests. Lint reported one existing warning in a skill script. That run used a fixture for remote product imagery and checked the documented width matrix.

The documentation refresh reran the build, typecheck, all 112 Vitest tests, and three Chromium checks covering shared alignment, compact shop and product details, and checkout actions. These checks passed. Lint retained the same warning. The standalone database checks and production smoke tests were outside this local run.

## Release gate

Run the applicable pricing, delivery, combo, DB/RLS, API and browser tests on the release candidate. Verify active and inactive admin flows, keyboard and screen-reader behavior, other supported browsers, real image delivery and backup recovery. Record passed, failed and unrun checks and obtain owner acceptance before changing production settings. Local test results are evidence for the checked candidate, separate from production verification.
