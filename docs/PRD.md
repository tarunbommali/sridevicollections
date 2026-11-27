# Product requirements
## Goal
Bring Sridevi Collections, Govindapuram, Srikakulam , online for ongoing retail and promotional sales. Guests browse and request orders through WhatsApp; administrators manage catalogue and stock.
## Scope
Customer: catalogue, search, categories, filters, sorting, product details, variants, exact stock, offers, comparisons, cart, coupons, delivery, pickup, WhatsApp checkout, sharing, English/Telugu, store information.
Admin: authentication, dashboard, products, variants, categories, images, inventory, history, low stock, expiry, combos, discounts, coupons, comparisons, imports, exports, bulk images, revenue, analytics, delivery, private QR, settings.
## Categories
Jewellery; Hair Accessories; Bags & Purses; Gift Items; Home Decor; Household Items; Toys & Games; Stationery; Cosmetics; Party Supplies; Baby Care; Personal Care. No subcategories.
## Acceptance
Guests can browse published products without login. Checkout validates current prices and stock. The customer manually sends the WhatsApp message and can record whether they sent or cancelled the attempt in their browser. The store confirms orders through WhatsApp. Order attempt snapshots stay on the customer’s device, and stock changes remain manual. Sale expiry returns products to normal pricing or the next eligible offer. The store remains open.
## Launch prerequisites
Verify physical stock, prices, expiry, actual WhatsApp number, address, hours, payment QR and delivery villages. 67 preliminary product identifications are not verified inventory.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
