# Business rules

| ID | Rule |
|---|---|
| BR01 | Auto SKU; variants have independent price, stock and selling unit. Active variant names must be unique within each product after trimming and case normalization. |
| BR02 | Unknown stock is null, never zero; do not publish until verified. |
| BR03 | Sold-out products remain visible at bottom and cannot be ordered. |
| BR04 | Low-stock threshold defaults to 3 and can vary by variant. Product details show the count only for an available variant at or below its threshold. Applicable expiry is required and expired products are blocked. |
| BR05 | Archive products and restore them to draft. Removing a variant deactivates it and preserves inventory history. The product editor blocks removal of the last active variant. The database also guards the last active variant for a published product. |
| BR06 | Stock adjustments are manual, atomic, idempotent and audited. |
| BR07 | Combo capacity is minimum floor(component stock / required quantity); aggregate shared demand across cart; no nested combos. |
| BR08 | Automatic discount priority product > category > store; no stacking; within the same priority, the lowest effective price applies. |
| BR09 | Apply one case-insensitive coupon after automatic discounts. Evaluate the coupon minimum against the items subtotal after automatic discounts. Apply the coupon only to eligible items and enforce its optional maximum discount. |
| BR10 | Whole rupees; clamp discount to eligible amount; deterministic rounding and fixed coupon allocation. The variant editor requires a selling price and accepts an optional original price at or above the selling price. Display whole percentages rounded down against the higher of MRP and regular selling price. |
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

`selling_price` sets the explicit selling price. When omitted, `original_price` can supply a new variant's starting selling price and update an existing selling price when it was unknown or matched the previous original price. A separately set selling price remains in place. Published products must keep verified prices, stock, and applicable expiry dates. Stock changes are audited, including when unknown stock is first verified as zero. `image_filename` stores a reference on the variant for later image handling.

The saved Google Sheet feeds the same preview and validation as CSV upload. Fetching a sheet prepares a preview. Catalogue updates require explicit import confirmation.

## Worked example

For illustration, a ₹500 item with a 20% automatic discount costs ₹400. A further 10% coupon deducts ₹40, leaving a ₹360 items subtotal. Eligible delivery at ₹20 brings the total to ₹380. A combo requiring two scrunchies, one pair of earrings and one box has capacity 5 with 20 scrunchies, 12 pairs of earrings and 5 boxes.

## Catalogue and promotion display

Displayed savings use the current effective price and the higher of the regular selling price and valid MRP. Recommendations are for browsing. They exclude the current product and favor the same category before considering featured or other in-stock products. A promotional announcement can show a coupon code only while that coupon is active and public.

Shop’s price range uses the default variant’s effective selling price. Discount filtering and sorting use its displayed savings. The Best deals filter uses the catalogue’s best-deal flag. Sold-out products remain last under every sort.

Website sharing includes the selected coupon and campaign copy only while the coupon is active, public, and within its validity window. The share message states any minimum, discount cap, and selected-product restriction. After manual WhatsApp confirmation, the alternate message says the shopper sent an order request and contains no order or customer details.

A category can use a configured thumbnail. Clearing it restores automatic storefront imagery, using a catalogue photo if available and a neutral placeholder otherwise.

## Gift packing

Admins enable gift packing per product in the product editor. Existing and new products start ineligible. In Settings, admins can change the default ₹25 charge per pack or turn on a store-wide free-packing offer for eligible products. At checkout, a shopper can select zero to the ordered quantity for each eligible line. Each selected unit is one pack. Packing is a separate charge after merchandise pricing and does not count toward coupon or delivery thresholds. The server verifies eligibility, quantity and price again before preparing the WhatsApp draft, which lists how many of each item to wrap.

Store-policy drafts remain subject to owner review. See [Product requirements](PRD.md) and [Release verification](TEST_CASES.md).
