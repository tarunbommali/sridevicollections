-- Phase 2: Foreign-key, lookup, and constraint indexes

create index idx_categories_active_order on public.categories (is_active, display_order);

create index idx_products_category_id on public.products (category_id);
create index idx_products_status_published on public.products (status, published_at desc);
create index idx_products_featured on public.products (is_featured) where status = 'published';

create index idx_product_variants_product_id on public.product_variants (product_id);
create index idx_product_variants_active_stock on public.product_variants (is_active, stock_quantity);
create unique index uq_product_variants_default_per_product on public.product_variants (product_id) where is_default = true;

create index idx_product_images_product_order on public.product_images (product_id, display_order);
create index idx_product_images_variant_id on public.product_images (variant_id) where variant_id is not null;
create unique index uq_product_images_primary_per_product on public.product_images (product_id) where is_primary = true;

create index idx_stock_movements_variant_created on public.stock_movements (variant_id, created_at desc);
create index idx_stock_movements_reason_created on public.stock_movements (reason, created_at desc);

create index idx_combo_components_component_variant on public.combo_components (component_variant_id);

create index idx_discount_campaigns_active_window on public.discount_campaigns (is_active, starts_at, ends_at);
create index idx_discount_targets_discount_id on public.discount_targets (discount_id);
create index idx_discount_targets_product_id on public.discount_targets (product_id) where product_id is not null;
create index idx_discount_targets_category_id on public.discount_targets (category_id) where category_id is not null;

create index idx_coupons_active_window on public.coupons (is_active, starts_at, ends_at);
create index idx_coupon_targets_coupon_id on public.coupon_targets (coupon_id);
create index idx_coupon_targets_product_id on public.coupon_targets (product_id) where product_id is not null;
create index idx_coupon_targets_category_id on public.coupon_targets (category_id) where category_id is not null;

create index idx_comparisons_product_active on public.product_price_comparisons (product_id, is_active);

create index idx_delivery_zones_active_order on public.delivery_zones (is_active, display_order);

create index idx_revenue_entries_date on public.revenue_entries (entry_date desc) where voided_at is null;
create index idx_revenue_entries_category_id on public.revenue_entries (category_id) where category_id is not null;

create index idx_image_upload_sessions_admin on public.image_upload_sessions (admin_id, status);
create index idx_image_cleanup_jobs_pending on public.image_cleanup_jobs (status, next_retry_at);
create index idx_admin_audit_logs_created on public.admin_audit_logs (created_at desc);
create index idx_admin_audit_logs_entity on public.admin_audit_logs (entity_type, entity_id);
