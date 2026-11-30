# API design

Routes are under `/api/v1`. JSON responses use `{ success: true, data }` or `{ success: false, error: { code, message } }`. File downloads use their own content types. Protected admin routes verify both the authenticated user and active admin membership. Responses that contain admin or checkout data use `no-store`.

`POST /api/v1/admin/import/json` accepts optional `sku` on product rows. A preview with an existing product SKU selects an update even when the name differs. Commit rechecks the SKU and selected active variant. Omit `sku` for new products.

## Route inventory

| Method | Path relative to `/api/v1` |
|---|---|
| GET | `/health`, `/products`, `/products/:slug`, `/categories`, `/offers`, `/delivery-areas`, `/store`, `/announcement`, `/search-suggestions`, `/website-share` |
| POST | `/cart/validate`, `/checkout/whatsapp` |
| GET | `/admin/me`, `/admin/dashboard`, `/admin/inventory`, `/admin/inventory/movements` |
| GET, POST | `/admin/products`, `/admin/categories`, `/admin/discounts`, `/admin/coupons`, `/admin/delivery-areas`, `/admin/revenue` |
| GET, PATCH | `/admin/products/:id`, `/admin/settings` |
| PATCH | `/admin/products/:id/status`, `/admin/products/:id/images/reorder` |
| POST | `/admin/products/bulk-action`, `/admin/products/:id/variants`, `/admin/inventory/adjust`, `/admin/images/signature` |
| PATCH, DELETE | `/admin/variants/:id`, `/admin/categories/:id`, `/admin/discounts/:id`, `/admin/coupons/:id`, `/admin/delivery-areas/:id`, `/admin/revenue/:id`, `/admin/comparisons/:id`, `/admin/images/:id` |
| GET, PUT | `/admin/combos/:id/components` |
| GET, POST | `/admin/products/:id/comparisons`, `/admin/products/:id/images` |
| GET, POST | `/admin/gallery` |
| GET | `/admin/gallery/:id/download` |
| GET | `/admin/gallery/folder-preview` |
| GET, POST, DELETE | `/admin/settings/payment-qr` |
| GET | `/admin/import/template`, `/admin/export/products`, `/admin/export/stock-movements` |
| POST | `/admin/import/preview`, `/admin/import/commit`, `/admin/import/batch`, `/admin/import/google-sheets` |
| POST, DELETE | `/admin/announcements` |
| POST | `/cron/cleanup-images` |

## Catalogue and announcements

- Paginated `GET /admin/products` accepts `galleryCounts=1` to include `gallery_images` as an array of image IDs for each product. Bulk photo assignment uses this to show remaining slots and rechecks the destination gallery before upload.
- `GET /admin/gallery` supports `search`, `status` (`all`, `linked`, `unassigned`), `categoryId`, `productId`, and `page`. Use `POST /admin/gallery` for rename, link, reassign, unlink, delete, and standalone signed-upload registration. Rename accepts image IDs and base names, appending the stored original extension. Deletion requires `confirmed: true` and an unlinked asset.
- `GET /admin/gallery/folder-preview` returns a paginated read-only plan for legacy product assets. Set `verify=1` to check the actual Cloudinary folders and current delivery URLs for that page.
- `POST /admin/images/signature` returns `uploadFields`. Send every field unchanged with the upload signature so the signed folder, overwrite protection, and private delivery type are preserved.
- Catalogue parameters are `search`, `category`, `minPrice`, `maxPrice`, `inStock`, `featured`, `bestDeal`, `onSale`, `sort`, `page` and `limit`. Sort values are `featured`, `price_asc`, `price_desc`, `newest` and `discount`. Price bounds use the default variant’s effective selling price. `onSale=true` requires a displayed saving, and `sort=discount` orders by displayed discount percentage. Sold-out products remain last. Page defaults to 1 and limit to 20, with a maximum of 50.
- `PATCH /admin/categories/:id` changes only the supplied fields. Set `imageUrl` to a public HTTPS Cloudinary image delivery URL to use a custom thumbnail, or `null` to clear it and restore automatic storefront imagery.
- For a file upload, the same PATCH accepts `multipart/form-data` with a JSON string in `fields` and one JPEG, PNG or WebP file in `thumbnail` up to 1 MiB after compression. Omit `imageUrl` when uploading a file. The server signs the Cloudinary upload and stores the returned thumbnail on the category.
- Search suggestions require 1–120 trimmed characters. They return up to five published, priced products in `items` and five active categories in `collections`. Items contain `id`, `slug`, `name`, `category: { slug, name }` and `thumbnailUrl`. Collections contain `id`, `slug`, `name` and `thumbnailUrl`. Products match name, brand, SKU or category text. Collection matches use the name, slug or available Telugu label. A missing thumbnail is `null`.
- The public announcement route returns `{ announcement }`, with `null` outside a live schedule. It returns a linked coupon code only while the coupon is active and public. Admin create and update accept `{ id?, announcement }`. Delete takes `id` in the query. Dates use ISO timestamps. An optional CTA uses a storefront-relative path. A countdown requires an end time.
- The website share route returns `{ offer }` with `no-store`. The offer contains the selected live public coupon's code, discount, restrictions, end time, and localized campaign lines, or is `null` when unavailable. The active-admin settings PATCH accepts `websiteShare: { couponId, messageEn, messageTe }`. Supply `null` as the coupon ID to clear the selection and its copy.

## Cart and WhatsApp checkout

Send `items` as `{ variantId, quantity }` records with unique UUID variant IDs, 1–999 units per line and up to 50 lines. `couponCode` and `areaId` may be null. `fulfillment` defaults to `pickup`. Delivery requests use the selected area UUID.

Validation returns `pricing`, `totalSavings`, `delivery`, `grandTotal`, `orderingEnabled`, `issues`, `lineDetails`, `unavailableLines` and `quoteFingerprint`. Order lines include the public product slug, thumbnail, reference and selling unit prices, effective offer price, discount percentage, savings and the subtotal before the cart coupon. `availableStock` accounts for the other cart lines that use the same stock and is null when standalone stock is unknown. Unavailable lines identify the variants that shoppers can remove from their cart. Required pricing, stock or settings read failures return 503.

Validation may also return `couponPreview` for the active public coupon whose code the shopper supplied. The preview carries calculation terms and restricts targeted coupons to eligible products in the submitted cart. The browser uses it to estimate discounts during quantity changes. The server validates the code, stock and prices independently at checkout.

An item can also carry an optional integer `giftPackQuantity` between zero and its order quantity. Validation returns `giftPackingEligible` and the accepted `giftPackQuantity` on each line, plus a `giftPacking` summary with `unitPrice`, `packCount`, and `charge`. The server prices packing from store settings. Selected line quantities and the charge are part of the acknowledged quote. Admin product writes accept `giftPackingEligible`, and admin settings writes accept `giftPackingFee` and `giftPackingFree`.

Checkout adds `phone`, optional `name`, `address`, `landmark`, `notes`, `language`, `acknowledgedTotal` and `acknowledgedQuote`. Submit the last displayed `quoteFingerprint` as `acknowledgedQuote`. Phone input must contain at least 10 digits. Delivery requires an address. Supported message languages are `en` and `te`. The server recalculates the cart before returning the draft. Validation issues or a changed acknowledged total or quote set `requiresReview` and return null `message` and `whatsappUrl`. Changed quotes carry `reviewReason` of `total_changed` or `quote_changed`. A usable draft includes `message`, `whatsappUrl` and `requiresStoreConfirmation: true`.

Both routes rate-limit by IP and endpoint within each application instance. Cart validation allows 60 requests per minute and WhatsApp checkout allows 20. Rate-limit responses include `Retry-After`.

## Inventory, media and spreadsheets

Stock adjustments accept `operationId`, `variantId` and optional `notes`. Delta requests use `reason`, signed `quantityChange` and optional `isComboSale`. Counted requests use `mode: "count"`, `quantity` and `expectedQuantity`. Send `expectedQuantity: null` for opening stock. Changed counts and conflicting operation retries return 409. Stock history supports `variantId`, `limit` and `offset`.

Image uploads use a signed session followed by server verification. For payment QR, request an upload signature with `purpose: "payment_qr"`, upload to Cloudinary’s authenticated delivery type, and send `publicId` and `assetId` to the protected QR endpoint. The cleanup endpoint accepts `Authorization: Bearer <CRON_SECRET>`. See [image management](IMAGE_MANAGEMENT.md) for flow and operational requirements.

Download the Excel template from `GET /api/v1/admin/import/template`. Preview takes multipart `file` for one CSV or XLSX file up to 4 MiB and 5,000 data rows. Set `googleSheetsImportUrl` through the settings PATCH and use `POST /api/v1/admin/import/google-sheets` to preview the saved sheet. Supply `null` to clear the URL. Both preview paths return row results and an `operationId`. File commit accepts the same file with `operationId` and `confirmed=true`. The Products UI commits preview rows in sequential batches of up to 200 through `POST /api/v1/admin/import/batch`, sending `operationId`, a zero-based `batchIndex`, `rows`, and `confirmed: true`. A retry with the same operation, batch and payload returns the original result.

`GET /api/v1/admin/export/products?format=csv` is the default export. Use `?format=xlsx` for Excel. Both use the template columns and include draft products.
