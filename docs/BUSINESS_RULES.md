# Business rules
| ID | Rule |
|---|---|
| BR01 | Auto SKU; variants have independent price, stock and selling unit. Active variant names must be unique within each product after trimming and case normalization. |
| BR02 | Unknown stock is null, never zero; do not publish until verified. |
| BR03 | Sold-out products remain visible at bottom and cannot be ordered. |
| BR04 | Low-stock default 3; applicable expiry required; expired products blocked. |
| BR05 | Archive products and restore them to draft. Removing a variant deactivates it and preserves inventory history. Unpublish before removing the last active variant. |
| BR06 | Stock adjustments are manual, atomic, idempotent and audited. |
| BR07 | Combo capacity is minimum floor(component stock / required quantity); aggregate shared demand across cart; no nested combos. |
| BR08 | Automatic discount priority product > category > store; no stacking; same priority lowest effective price proposed. |
| BR09 | Apply one case-insensitive coupon after automatic discounts. Evaluate the coupon minimum against the items subtotal after automatic discounts. Apply the coupon only to eligible items and enforce its optional maximum discount. |
| BR10 | Whole rupees; clamp discount to eligible amount; deterministic rounding and fixed coupon allocation. Admins maintain optional MRP and selling price separately per variant. Display whole percentages rounded down against the higher of MRP and regular selling price. |
| BR11 | Delivery minimum and free threshold use subtotal after all discounts, excluding delivery. Pickup no fee/minimum. |
| BR12 | Unsupported area pickup only when enabled; no slots. |
| BR13 | Phone required; name optional; delivery address required for delivery. No persistent customer records. |
| BR14 | Revalidate stock, expiry, price, coupon and delivery before WhatsApp; changes require review. The order message shows per-unit prices and highlights the original and offer prices where there is a saving. |
| BR15 | Customer manually sends the WhatsApp message and can mark the browser-local attempt as sent or cancelled. Pending and cancelled attempts keep the cart intact. A sent confirmation removes the snapshot quantities from the cart once. Store confirmation happens separately on WhatsApp. Stock changes remain manual. |
| BR16 | Private QR shared manually after confirmation; verify actual transaction, not screenshot. Pickup may pay in store. |
| BR17 | No negotiation or exchange; defective/incorrect items handled manually. |
| BR18 | Competitor entries manually verified, identical/similar marked; unknown delivery not free; savings product-only. |
| BR19 | Excel/CSV SKU upsert; new drafts; blank existing values preserve unless explicitly cleared; stock changes audited. |
| BR20 | English default, Telugu UI/messages; do not translate product names automatically. |
| BR21 | Actual revenue manually entered, estimated revenue from sold snapshots; never sum as independent sales. Unknown costs not zero. |
| BR22 | Multiple equal admins manually provisioned; no admin management UI. |
| BR23 | Ordering toggle blocks checkout; sale expiration does not close store. |
| BR24 | Store contact/address/hours displayed; only WhatsApp number editable among those identity fields. |
| BR25 | Maximum four images, placeholders allowed; private QR excluded from public API. |
## Bulk product spreadsheet behavior

Match products and variants by their respective SKUs and categories by existing names. Products with multiple variants can repeat their product SKU across rows. Each variant SKU can appear once. New products are drafts and existing products keep their status. Blank update cells preserve values, while blank prices and stock on new variants stay unknown. Rows that make no changes are skipped.

`original_price` sets a new variant's starting selling price and updates an existing selling price when it was unknown or matched the previous original price. A separately set selling price remains in place. Published products must keep verified prices, stock, and applicable expiry dates. Stock changes are audited, including when unknown stock is first verified as zero. `image_filename` stores a reference on the variant for later image handling.

## Worked example
₹500 minus 20% product discount = ₹400; 10% coupon = ₹40; subtotal ₹360; eligible delivery ₹20; total ₹380. Example only. Combo with 20 scrunchies (2 required), 12 earrings (1), 5 boxes (1) has capacity 5.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
