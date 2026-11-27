# Database design
18 proposed application tables; UUID keys unless noted. Whole rupee integer prices, bigint aggregates, timestamptz timestamps, date expiry. Foreign keys and indexes on lookup/relationship columns.
| Table | Principal fields |
|---|---|
| admin_profiles | id references auth.users, full_name, is_active |
| categories | name, slug unique, description, image_url, image_public_id, display_order, is_active |
| products | sku unique, name, slug unique, category_id, description, brand, type, status, is_featured, is_best_deal, is_clearance, requires_expiry, published_at, archived_at, created_by, updated_by |
| product_variants | product_id, sku unique, name, attributes JSONB, purchase_cost nullable, original_price nullable, stock_quantity nullable, selling_unit, units_per_pack, low_stock_threshold, expiry_date, is_default, is_active |
| product_images | product_id, variant_id nullable, cloudinary_public_id, asset_id, secure_url, alt_text, width, height, file_size_bytes, format, display_order, is_primary |
| stock_movements | variant_id, operation_id, previous_quantity, quantity_change, new_quantity, reason, unit_sale_price, sale_amount, unit_purchase_cost, category_id_snapshot, combo_variant_id, notes, performed_by, created_at |
| combo_components | combo_variant_id, component_variant_id, quantity_required |
| discount_campaigns | name, description, scope, type, value, starts_at, ends_at, is_active, created_by |
| discount_targets | discount_id, product_id or category_id |
| coupons | code unique uppercase, name, description, type, value, minimum_cart_value, applies_to_all, starts_at, ends_at, is_active, is_public, created_by |
| coupon_targets | coupon_id, product_id or category_id |
| product_price_comparisons | product_id, variant_id optional, platform_name, competitor_product_name, competitor_price, delivery_charge nullable, comparison_type, product_url, last_verified_at, is_active |
| delivery_zones | name, minimum_order_amount, delivery_charge, free_delivery_threshold nullable, is_active, display_order |
| store_settings | singleton id=1, store_name, address, contact_number, whatsapp_number, opening_hours, ordering_enabled, home_delivery_enabled, pickup_enabled, default_language, default_low_stock_threshold, payment_qr_public_id, payment_qr_asset_id |
| revenue_entries | entry_date, amount, category_id optional, description, recorded_by, voided_at, voided_by |
| image_upload_sessions | product_id, admin_id, expected_public_id, purpose, status, expires_at |
| image_cleanup_jobs | public_id, asset_id, delivery_type, status, attempts, next_retry_at, last_error |
| admin_audit_logs | admin_id, action, entity_type, entity_id, previous_values, new_values, created_at |
## Enums and constraints
Product status draft/published/unpublished/archived; type standard/combo; selling unit piece/pair/pack/dozen/set/combo; stock reason initial_stock/new_stock/sold/damaged/lost/expired/correction; discount type percentage/fixed_amount/fixed_price; scope product/category/store; comparison identical/similar. Stock nonnegative or null; unique operation_id + variant_id; no nested combos; positive component quantity; target XOR product/category; maximum four images enforced transactionally. One primary image when images exist. Archive preserves history.
## RPC proposal
is_admin, generate_product_sku, create_product, publish_product, bulk_publish_products, adjust_stock, sell_combo, get_combo_stock, register_product_image, get_checkout_snapshot, get_dashboard_metrics. Restrict execution and use fixed search paths. RLS on all tables; public safe projections, no raw private columns. No direct stock writes. Migrations: enums/auth, catalogue, inventory, promotions, settings/revenue, media/audit, indexes, RPC, grants/RLS, seed. SQL migrations remain to be implemented.

Migration `20261126000013_product_import.sql` makes variant selling prices nullable and stores spreadsheet image filenames as variant references. The active-admin import RPC applies the batch and its stock movements in one transaction. It uses the existing audit log to identify safe retries.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
