# Product requirements

## Goal

Help customers of Sridevi Collections in Govindapuram, Srikakulam browse gifts and everyday essentials and request pickup or delivery through WhatsApp. Give store staff one place to manage catalogue, availability, promotions and recorded sales.

## Customer scope

- Browse by collection, search from the shared navbar with product suggestions, and filter or sort the catalogue. Choose a product variant, share the product, or browse related items.
- View current selling price, reference price and applicable savings. Surface low stock on product details and low or sold-out states on catalogue cards. Product names and descriptions come from the catalogue.
- Use the shop on mobile, tablet and desktop in English or Telugu. The desktop layout caps the content width and uses compact square product cards and an uncropped gallery.
- Share the storefront from the header or after confirming that the WhatsApp message was sent. The share follows the selected language and can include one current public coupon with its conditions.
- Manage quantities and coupons in the browser cart. At checkout, choose an enabled fulfillment option and provide the required contact details.
- Send the prepared order request manually on WhatsApp. On return, mark the browser-local attempt as sent or cancelled. Store acceptance, stock changes and payment confirmation are handled separately.
- Find store directions, contact information and policy drafts from the homepage or information pages.

## Admin scope

Manually provisioned administrators manage products, variants, category images, promotions, coupon targets and the optional website-sharing offer, announcements, inventory and expiry, combo components, competitor price comparisons, import and export, delivery zones, ordering settings, the private payment QR, and actual versus estimated revenue. Product imports can start from a CSV/XLSX upload or a saved Google Sheet and require review and confirmation before writing catalogue data.

The seeded collections are Jewellery, Hair Accessories, Bags & Purses, Gift Items, Home Decor, Household Items, Toys & Games, Stationery, Cosmetics, Party Supplies, Baby Care and Personal Care. The catalogue uses a flat category hierarchy.

## Acceptance and release

Guests can browse published products without an account. Checkout recalculates all prices and delivery fees and checks stock and expiry. An offer ending changes effective prices while the catalogue remains open. Pending and cancelled WhatsApp attempts retain the cart. Marking an attempt as sent removes the snapshot quantities once.

Before release, the owner verifies physical stock, prices, expiry dates, WhatsApp contact, address, hours, payment QR, delivery areas and fees, and store-policy copy. Preliminary product identifications and example values are separate from verified inventory. Use the [business rules](BUSINESS_RULES.md) for behavior and the [deployment runbook](DEPLOYMENT.md) for release checks.
