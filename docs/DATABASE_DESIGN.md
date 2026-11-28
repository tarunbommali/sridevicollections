# Database design

The [MVP baseline](../supabase/migrations/20261128041155_mvp_baseline.sql) defines the schema for fresh installations. New changes use versioned migrations. Prices use whole-rupee integers, aggregates use bigint, and expiry uses calendar dates.

| Table | Principal fields |
|---|---|
| admin_profiles | id references auth.users, full_name, is_active |
| categories | name, slug unique, description, image_url, image_public_id, display_order, is_active |
| products | sku unique, name, slug unique, category_id, description, brand, type, status, is_featured, is_best_deal, is_clearance, requires_expiry, published_at, archived_at, created_by, updated_by |
| product_variants | product_id, sku unique, name, attributes JSONB, purchase_cost nullable, selling_price nullable, original_price nullable, import_image_filename nullable, stock_quantity nullable, selling_unit, units_per_pack, low_stock_threshold, expiry_date, is_default, is_active |
| product_images | product_id, variant_id nullable, cloudinary_public_id, asset_id, secure_url, alt_text, width, height, file_size_bytes, format, display_order, is_primary |
| stock_movements | variant_id, operation_id, previous_quantity, quantity_change, new_quantity, reason, unit_sale_price, sale_amount, unit_purchase_cost, category_id_snapshot, combo_variant_id, notes, performed_by, created_at |
| combo_components | combo_variant_id, component_variant_id, quantity_required |
| discount_campaigns | name, description, scope, type, value, starts_at, ends_at, is_active, created_by |
| discount_targets | discount_id, product_id or category_id |
| coupons | code unique uppercase, name, description, type, value, minimum_cart_value, maximum_discount nullable, applies_to_all, starts_at, ends_at, is_active, is_public, created_by |
| announcements | bilingual title and description, starts_at, ends_at nullable, show_countdown, optional coupon_id and CTA, is_dismissible, is_active |
| coupon_targets | coupon_id, product_id or category_id |
| product_price_comparisons | product_id, variant_id optional, platform_name, competitor_product_name, competitor_price, delivery_charge nullable, comparison_type, product_url, last_verified_at, is_active |
| delivery_zones | name, minimum_order_amount, delivery_charge, free_delivery_threshold nullable, is_active, display_order |
| store_settings | singleton id=1, store_name, address, contact_number, whatsapp_number, opening_hours, ordering_enabled, home_delivery_enabled, pickup_enabled, default_language, default_low_stock_threshold, payment_qr_public_id, payment_qr_asset_id, google_sheets_import_url, google_sheets_last_fetched_at, website_share_coupon_id, website_share_message_en, website_share_message_te |
| revenue_entries | entry_date, amount, category_id optional, description, recorded_by, voided_at, voided_by |
| image_upload_sessions | product_id, admin_id, expected_public_id, purpose, status, expires_at |
| image_cleanup_jobs | public_id, asset_id, delivery_type, status, attempts, next_retry_at, last_error |
| admin_audit_logs | admin_id, action, entity_type, entity_id, previous_values, new_values, created_at |
## Enums and constraints
Product status draft/published/unpublished/archived; type standard/combo; selling unit piece/pair/pack/dozen/set/combo; stock reason initial_stock/new_stock/sold/damaged/lost/expired/correction; discount type percentage/fixed_amount/fixed_price; scope product/category/store; comparison identical/similar. Stock nonnegative or null; unique operation_id + variant_id; no nested combos; positive component quantity; target XOR product/category; maximum four images enforced transactionally. One primary image when images exist. Archive preserves history.
## Database functions

The app uses `adjust_stock`, `set_counted_stock`, and `sell_combo` for inventory changes. `update_admin_variant` records stock changes made through the variant editor. `import_products` and `register_product_image` handle atomic imports and image registration. `save_admin_coupon` updates a coupon and replaces its targets atomically. Policies use `is_admin` to enforce active administrator access.

The repository has no current application calls to `generate_product_sku`, `get_combo_stock`, or `public_product_variants`. Check hosted database usage and external clients before changing or removing these objects.

Variant selling prices remain nullable, and spreadsheet image filenames are stored as variant references. The active-admin import RPC applies the batch and its stock movements in one transaction. It uses the existing audit log to identify safe retries.

## Migration and access notes

- The baseline includes separate spreadsheet selling prices and MRP, counted stock with a concurrency check, scheduled announcements, coupon caps, and private saved sheet settings.
- The public website share view exposes only the selected eligible coupon and campaign copy. Deleting the coupon clears the store settings reference.
- The image cleanup route uses a server-only `service_role` client with an explicit `SELECT, UPDATE` grant on its queue. Application media is hosted in Cloudinary.
- Customer order attempts are browser-local. The schema covers the catalogue, inventory, promotions, configuration, media and admin records.

See the [Supabase setup guide](../supabase/README.md) for migration verification and disposable-database tests.
