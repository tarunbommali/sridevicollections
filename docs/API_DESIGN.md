# API design
All public and admin endpoints use /api/v1. JSON success: {success:true,data:{}}; error: {success:false,error:{code,message}}. Zod validation; admin auth and active profile on every protected request; no raw stack traces.
| Method | Path (relative to /api/v1) |
|---|---|
| GET | /products, /products/:slug, /categories, /offers, /delivery-areas, /store |
| GET | /search-suggestions |
| POST | /cart/validate, /checkout/whatsapp |
| GET POST | /admin/products, /admin/categories, /admin/discounts, /admin/coupons, /admin/delivery-areas, /admin/revenue |
| GET PATCH | /admin/products/:id, /admin/settings |
| PATCH | /admin/products/:id/status |
| POST | /admin/products/bulk-action, /admin/products/:id/variants |
| PATCH DELETE | /admin/variants/:id, /admin/categories/:id, /admin/discounts/:id, /admin/coupons/:id, /admin/delivery-areas/:id, /admin/revenue/:id |
| GET PUT | /admin/combos/:id/components |
| GET | /admin/inventory, /admin/inventory/movements, /admin/dashboard |
| POST | /admin/inventory/adjust |
| GET POST | /admin/products/:id/comparisons |
| PATCH DELETE | /admin/comparisons/:id |
| POST | /admin/images/signature, /admin/products/:id/images |
| PATCH DELETE | /admin/images/:id |
| PATCH | /admin/products/:id/images/reorder |
| GET POST DELETE | /admin/settings/payment-qr (signed upload protocol to be finalized) |
| GET | /admin/import/template, /admin/export/products, /admin/export/stock-movements |
| GET | /announcement |
| POST, DELETE | /admin/announcements |
| POST | /admin/import/preview, /admin/import/commit |
Catalogue query: search, category, minPrice, maxPrice, inStock, featured, bestDeal, sort, page, limit (20 default proposed). Cart request: items [{variantId,quantity}], couponCode, fulfillment, areaId. Checkout adds phone, optional name, address for delivery, optional landmark/notes, language and acknowledged pricing snapshot. Response includes validated pricing, issues or message, whatsappUrl and requiresStoreConfirmation. Never trust client price. Errors: 400 validation, 401 unauthenticated, 403 forbidden, 404 missing, 409 conflict, 429 rate limit, 502 upstream failure. Admin and checkout no-store.

Stock adjustments accept `operationId`, `variantId`, and optional `notes`. Existing delta requests use `reason`, signed `quantityChange`, and optional `isComboSale`. Counted requests use `mode: "count"`, `quantity`, and `expectedQuantity`. Send `expectedQuantity: null` for opening stock. A changed stock count or conflicting idempotency key returns 409. Variant history accepts `variantId`, `limit`, and `offset`.

Cart validation includes a public thumbnail, original and selling unit prices, the effective offer price, and savings for each item. Cart-wide savings include any applied coupon. Display savings leave the checkout total calculation unchanged.

Search suggestions accept a trimmed `search` parameter of 2–120 characters and return up to five published, priced products as `items` with `id`, `slug`, and `name`. Matching uses the same name, brand, SKU, and category text as the catalogue.

## Bulk product spreadsheets

Download the Excel template at `GET /api/v1/admin/import/template`. Send a `file` field as multipart form data to preview an Excel or CSV import of up to 500 data rows. The preview returns row results, product counts, and an `operationId`. Send the same file, `operationId`, and `confirmed=true` to commit. Review any row errors returned by commit before trying again. A failed validation saves no changes. Retrying a confirmed request with the same ID and payload returns the original result.

Use `GET /api/v1/admin/export/products?format=csv` (the default) or `?format=xlsx`. Both exports use the template columns and include draft products.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
