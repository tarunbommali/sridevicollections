# Image management

Product images use signed direct browser uploads to Cloudinary and authenticated registration of metadata in Supabase. Admins can upload, preview, choose the primary image, reorder, replace and delete product images. The metadata supports optional variant association.

## Product image flow

1. Select a JPEG, PNG or WebP file up to 20 MiB. Before upload, the browser removes original metadata and fits the image within 1200 px on its longest edge, preserving proportions and avoiding upscaling. It uses lossless PNG for PNG inputs that fit the 1 MiB limit, or for other photos when that also saves space. Otherwise it tries quality settings from 0.95 down to 0.80 and uses the first that fits. PNG and WebP inputs retain transparency.
2. Request a short-lived upload signature for the product, or a replacement signature for an existing image. Upload the processed file directly to Cloudinary.
3. Register the returned asset with the product. The server verifies the upload session, expected public ID, asset ID and media constraints using Cloudinary metadata. Registration enforces the four-image limit and handles retries.
4. With the Product Gallery migration, replacement changes the selected product link and retains the previous asset in the gallery. Unlinking the primary photo promotes another image when available. Archiving preserves images and history.

The editor handles one file per upload. The SKU filename mapper recognizes names such as `SLC-001_01.jpg` and checks duplicates and the product image limit. Spreadsheet `image_filename` values are variant references. They do not upload or attach media.

## Product Gallery

Open Admin → Products → Product Gallery to find linked and unassigned images by filename, product name, SKU, category or product. The product editor can also open the gallery with that product preselected as a destination.

- Rename one image or select several and preview numbered filenames before saving. Product-name numbering is available for images with one linked product each. A rename preserves the original extension and changes only the editable display name and its update timestamp. Downloads use the display name.
- Link an existing image to another product, reassign it, or unlink it from a selected product. Each product can have up to four photos. Primary and ordering controls apply to the selected association. Permanent deletion is available only after all product links are removed and queues Cloudinary cleanup.
- Choose **Select images** to pick one or more files, or **Select folder** to include photos in a folder and its subfolders. The upload dialog reports skipped files that are unsupported, empty or over 20 MiB. Upload eligible photos to **Unassigned**, or choose an existing product to link them during upload. Gallery uploads check the original file checksum against assets that have a recorded checksum.
- The destination dialog closes when you start a batch. The collapsible **Photo uploads** panel stays available as you navigate the admin portal. Add more photos at any time. Up to three files are processed concurrently, and an image counts as completed once its metadata is saved. Successful uploads refresh the gallery and linked product thumbnails.
- The queue waits for connectivity, retries transient failures with backoff, and supports per-file retry, retrying all failures and cancelling files before metadata finalization. Pending files and their upload checkpoints are stored per admin in IndexedDB when available. Closing the browser pauses the work. Reopen the admin portal in the same browser and account to recover it. A previously uploaded image can retry registration without uploading again while its signing session is valid.

Apply `20261130230000_product_gallery.sql` to enable the tab on a target database. The migration preserves existing product image IDs, URLs and links. Older uploads did not record local filenames, so the migration derives a filename from the saved Cloudinary path. New uploads record the original filename when requesting the signed upload session.

## Cloudinary folders

New signed uploads verify Dynamic Folder Mode and use `asset_folder` separately from a randomly generated `slc_img_…` public ID. Folder paths and display names can change without changing a delivery URL. Uploads disable overwrite. Product images start in `sridevi-collections/products/{category-slug}` or `products/unassigned`. Category thumbnails use `categories` and authenticated payment QR uploads use `store/payment`. The paths `branding/logos`, `branding/banners`, `branding/icons`, `marketing/offers`, `marketing/campaigns` and `store/general` are reserved for future managed uploads. Existing static branding assets still use their current delivery.

Local development defaults to the `development` namespace, and Vercel previews default to `staging`. Set `CLOUDINARY_ASSET_ENV` to either namespace to override the default. Production uses the `sridevi-collections` root.

Apply `20261201000000_cloudinary_asset_folders.sql` after the gallery migration. New product media records keep the verified folder and asset type. Supabase remains authoritative for image names and product links. The existing authenticated image cleanup cron also reconciles up to four managed assets per run. It moves cross-category assets to `products/shared`, uncategorized or unlinked assets to `products/unassigned`, and other assets to the current category folder. Folder moves and Cloudinary display-name updates use the immutable asset ID and leave the public ID and stored delivery URL intact. Failures stay pending for a later run.

Open **Product Gallery → Folder migration preview** to see proposed folders for existing product assets. Use **Check current folders and URLs** to request a read-only comparison for that page. Existing assets remain outside automatic reconciliation until a migration is reviewed separately.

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
