# Test cases
All cases NOT RUN. P0 blocks launch; P1 important; P2 polish. Use isolated fixtures, never production stock.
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
| T22 | P1 | Return from WhatsApp/reload | Cart retained |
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
| T34 | P1 | Mobile 360px and desktop | No overflow, usable controls |
| T35 | P1 | Keyboard and screen reader | Labels and focus |
| T36 | P0 | Direct DB access as guest | Private tables/columns denied |
| T37 | P0 | XSS/SQL injection/CSRF | Rejected or safely rendered |
| T38 | P0 | Logs and browser bundle | No secrets/customer data |
| T39 | P1 | Offer boundary in IST | Correct start/end behaviour |
| T40 | P1 | Slow network/upstream failure | Recoverable error/placeholder |
| T41 | P1 | Archive and restore | History preserved; restore draft |
| T42 | P0 | QR replacement and WhatsApp change | Authorized and audited |
## Release gate
Unit pricing/delivery/combos; integration DB/RLS/RPC/API; Playwright guest and admin journeys; mobile Chrome/Firefox/Safari checks; owner UAT. All P0/P1 resolved or explicitly accepted, build/lint/typecheck pass, backup recovery and production smoke checks. Record actual results and evidence.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
