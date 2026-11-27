# Image management
Cloudinary signed direct upload, Supabase metadata. Camera/gallery, multi-select, crop, rotate, compress, preview, progress, retry, primary, reorder, replace, delete, variant association and bulk SKU mapping.
Original max 20 MB; processed max 1 MB; max dimension 1200; target 200–350 KB; quality .8; JPEG/PNG/WebP; reject SVG and executable formats. HEIC only if supported. Strip EXIF; preserve aspect ratio; no upscale. Use browser-image-compression and react-easy-crop if approved.
## Flow
Admin authorization → create short-lived upload session → signed browser upload → server verifies asset ID, expected public ID, format, size and purpose → transactional attachment. Same finalize retry returns existing result; conflicting payload rejected. Max four images across product/variants. First image primary; deletion promotes next; variant fallback primary. Replace only after new asset verified; queue old deletion. Archive preserves assets.
## Bulk
Filename SLC-001_01.jpg; preview mappings, flag duplicates and unknown SKU, manual mapping or skip. Proposed batch 50, upload concurrency 3, compression 2. Preserve existing images and enforce limit.
## Cleanup and privacy
Daily cleanup of app-managed unreferenced assets after 24h grace; retry transient failures, proposed five attempts. Private QR uses authenticated delivery, not merely a private folder; lossless, one active asset, authorized access only. Product CDN widths 120/160/200/400/600/800/1200; avoid double optimization.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
