# API design

Routes are under `/api/v1`. JSON responses use `{ success: true, data }` or `{ success: false, error: { code, message } }`. File downloads use their own content types. Protected admin routes verify both the authenticated user and active admin membership. Responses that contain admin or checkout data use `no-store`.

## Route inventory

| Method | Path relative to `/api/v1` |
|---|---|
| GET | `/health`, `/products`, `/products/:slug`, `/categories`, `/offers`, `/delivery-areas`, `/store`, `/announcement`, `/search-suggestions` |
| POST | `/cart/validate`, `/checkout/whatsapp` |
| GET | `/admin/me`, `/admin/dashboard`, `/admin/inventory`, `/admin/inventory/movements` |
| GET, POST | `/admin/products`, `/admin/categories`, `/admin/discounts`, `/admin/coupons`, `/admin/delivery-areas`, `/admin/revenue` |
| GET, PATCH | `/admin/products/:id`, `/admin/settings` |
| PATCH | `/admin/products/:id/status`, `/admin/products/:id/images/reorder` |
| POST | `/admin/products/bulk-action`, `/admin/products/:id/variants`, `/admin/inventory/adjust`, `/admin/images/signature` |
| PATCH, DELETE | `/admin/variants/:id`, `/admin/categories/:id`, `/admin/discounts/:id`, `/admin/coupons/:id`, `/admin/delivery-areas/:id`, `/admin/revenue/:id`, `/admin/comparisons/:id`, `/admin/images/:id` |
| GET, PUT | `/admin/combos/:id/components` |
| GET, POST | `/admin/products/:id/comparisons`, `/admin/products/:id/images` |
| GET, POST, DELETE | `/admin/settings/payment-qr` |
| GET | `/admin/import/template`, `/admin/export/products`, `/admin/export/stock-movements` |
| POST | `/admin/import/preview`, `/admin/import/commit` |
| POST, DELETE | `/admin/announcements` |
| POST | `/cron/cleanup-images` |

## Catalogue and announcements

- Catalogue parameters are `search`, `category`, `minPrice`, `maxPrice`, `inStock`, `featured`, `bestDeal`, `sort`, `page` and `limit`. Sort values are `featured`, `price_asc`, `price_desc` and `newest`. Page defaults to 1 and limit to 20, with a maximum of 50.
- Search suggestions require trimmed `search` text of 2–120 characters. They return up to five published, priced products as `items` with `id`, `slug` and `name`, matching name, brand, SKU or category text.
- The public announcement route returns `{ announcement }`, with `null` outside a live schedule. It returns a linked coupon code only while the coupon is active and public. Admin create and update accept `{ id?, announcement }`. Delete takes `id` in the query. Dates use ISO timestamps. An optional CTA uses a storefront-relative path. A countdown requires an end time.

## Cart and WhatsApp checkout

Send `items` as `{ variantId, quantity }` records with UUID variant IDs, 1–999 units per line and up to 50 lines. `couponCode` and `areaId` may be null. `fulfillment` defaults to `pickup`. Delivery requests use the selected area UUID.

Validation returns `pricing`, `totalSavings`, `delivery`, `grandTotal`, `orderingEnabled`, `issues` and `lineDetails`. Lines include the public product slug, thumbnail, reference and selling unit prices, effective offer price, discount percentage and savings. Savings display uses the pricing result.

Checkout adds `phone`, optional `name`, `address`, `landmark`, `notes`, `language` and `acknowledgedTotal`. Phone input must contain at least 10 digits. Delivery requires an address. Supported message languages are `en` and `te`. The server recalculates the cart before returning the draft. Validation issues or a changed acknowledged total set `requiresReview` and return null `message` and `whatsappUrl`. A changed total carries `reviewReason: "total_changed"`. A usable draft includes `message`, `whatsappUrl` and `requiresStoreConfirmation: true`.

Both routes rate-limit by IP and endpoint within each application instance. Cart validation allows 60 requests per minute and WhatsApp checkout allows 20. Rate-limit responses include `Retry-After`.

## Inventory, media and spreadsheets

Stock adjustments accept `operationId`, `variantId` and optional `notes`. Delta requests use `reason`, signed `quantityChange` and optional `isComboSale`. Counted requests use `mode: "count"`, `quantity` and `expectedQuantity`. Send `expectedQuantity: null` for opening stock. Changed counts and conflicting operation retries return 409. Stock history supports `variantId`, `limit` and `offset`.

Image uploads use a signed session followed by server verification. For payment QR, request an upload signature with `purpose: "payment_qr"`, upload to Cloudinary’s authenticated delivery type, and send `publicId` and `assetId` to the protected QR endpoint. The cleanup endpoint accepts `Authorization: Bearer <CRON_SECRET>`. See [image management](IMAGE_MANAGEMENT.md) for flow and operational requirements.

Download the Excel template from `GET /api/v1/admin/import/template`. Preview takes multipart `file` for one CSV or XLSX file up to 4 MiB and 5,000 data rows (or fetches from the saved Google Sheet URL via `POST /api/v1/admin/import/google-sheets`). Large imports commit sequentially in batches of 200 rows via `POST /api/v1/admin/import/batch`. The response includes row outcomes, counts and an `operationId`. Commit sends the same file with `operationId` and `confirmed=true`. Review row errors before retrying. Validation failures save no changes, and a confirmed retry with the same ID and payload returns the original result.

`GET /api/v1/admin/export/products?format=csv` is the default export. Use `?format=xlsx` for Excel. Both use the template columns and include draft products.
