# Image management

Product images use signed direct browser uploads to Cloudinary and authenticated registration of metadata in Supabase. Admins can upload, preview, choose the primary image, reorder, replace and delete product images. The metadata supports optional variant association.

## Product image flow

1. Select a JPEG, PNG or WebP file up to 20 MiB. Before upload, the browser removes original metadata and fits the image within 1200 px on its longest edge, preserving proportions and avoiding upscaling. It uses lossless PNG for PNG inputs that fit the 1 MiB limit, or for other photos when that also saves space. Otherwise it tries quality settings from 0.95 down to 0.80 and uses the first that fits. PNG and WebP inputs retain transparency.
2. Request a short-lived upload signature for the product, or a replacement signature for an existing image. Upload the processed file directly to Cloudinary.
3. Register the returned asset with the product. The server verifies the upload session, expected public ID, asset ID and media constraints using Cloudinary metadata. Registration enforces the four-image limit and handles retries.
4. Replacement attaches the verified asset before queuing the previous asset for cleanup. Removing the primary photo promotes another image when available. Archiving preserves images and history.

The editor handles one file per upload. The SKU filename mapper recognizes names such as `SLC-001_01.jpg` and checks duplicates and the product image limit. Spreadsheet `image_filename` values are variant references. They do not upload or attach media.

## Category thumbnails

In Categories, select Edit and choose a JPEG, PNG or WebP file. The editor previews it locally and applies the same compression limits as product images. Save Changes sends the compressed file to the active-admin category endpoint, which signs the Cloudinary upload, validates the returned metadata and saves the thumbnail with the category fields. Cancel discards the selection. Use default thumbnail clears the configured image. The admin preview uses a neutral placeholder, while storefront tiles can use an available product photo. Replacing a category thumbnail leaves the previous Cloudinary asset available for shared URLs.

Branding → Category Thumbnails prepares a copyable square image prompt for an existing or custom category. Upload the resulting file in Categories.

## Storefront delivery

Home serves 448, 896 and 1320 px desktop WebP candidates based on the rendered slot and pixel density. The mobile breakpoint keeps its dedicated artwork. Category links and placeholders render while automatic product thumbnails load.

Cards render square white frames with `object-contain`. Versioned Cloudinary product URLs use 240, 360, 540 and 720 px responsive candidates with automatic format and quality. The first shop product image loads eagerly and offscreen cards load lazily. Alternate card images load on mouse hover. A failed transformed URL falls back to the original source, then to a placeholder if needed.

Product detail photos keep the original source and use the full frame without inner padding or cropping. At desktop widths, the square photos stack in a gallery capped at 520 px. At smaller widths, photos fill the content width. Swipe or use arrow keys when multiple photos are available. Position dots appear below the image.

## Private QR and cleanup

Private payment QR uses the Cloudinary authenticated delivery type and active-admin API access. The public store API excludes QR metadata. Admins share the QR manually after confirming the order.

Replacement and deletion queue cleanup jobs. The repository exposes a bearer-protected POST endpoint that processes up to 20 eligible jobs and backs off on transient failures, stopping after five attempts. Verify the scheduler and database authorization in the target environment before relying on automatic cleanup. See [deployment](DEPLOYMENT.md) and [security](SECURITY.md).
