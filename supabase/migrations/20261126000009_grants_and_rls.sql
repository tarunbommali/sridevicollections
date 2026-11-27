-- Phase 2: Least-privilege grants and Row-Level Security (RLS) on all 18 tables

-- Enable RLS on every table in public
alter table public.admin_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.stock_movements enable row level security;
alter table public.combo_components enable row level security;
alter table public.discount_campaigns enable row level security;
alter table public.discount_targets enable row level security;
alter table public.coupons enable row level security;
alter table public.coupon_targets enable row level security;
alter table public.product_price_comparisons enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.store_settings enable row level security;
alter table public.revenue_entries enable row level security;
alter table public.image_upload_sessions enable row level security;
alter table public.image_cleanup_jobs enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Revoke default broad access before applying least-privilege grants
revoke all on all tables in schema public from anon, authenticated;

-- Public read grants (column-restricted for tables with private columns)
grant select on public.categories to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select (
  id, product_id, sku, name, attributes, selling_price, original_price,
  stock_quantity, selling_unit, units_per_pack, low_stock_threshold,
  expiry_date, is_default, is_active, created_at, updated_at
) on public.product_variants to anon;
grant select on public.product_images to anon, authenticated;
grant select on public.combo_components to anon, authenticated;
grant select on public.discount_campaigns to anon, authenticated;
grant select on public.discount_targets to anon, authenticated;
grant select on public.coupons to anon, authenticated;
grant select on public.coupon_targets to anon, authenticated;
grant select on public.product_price_comparisons to anon, authenticated;
grant select on public.delivery_zones to anon, authenticated;
grant select (
  id, store_name, address, contact_number, whatsapp_number, opening_hours,
  ordering_enabled, home_delivery_enabled, pickup_enabled, default_language,
  updated_at
) on public.store_settings to anon;

grant select on public.public_store_settings to anon, authenticated;
grant select on public.public_product_variants to anon, authenticated;

-- Authenticated (RLS enforces active admin) grants
grant select on public.admin_profiles to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.product_variants to authenticated;
grant select, insert, update, delete on public.product_images to authenticated;
grant select, insert on public.stock_movements to authenticated;
grant select, insert, update, delete on public.combo_components to authenticated;
grant select, insert, update, delete on public.discount_campaigns to authenticated;
grant select, insert, update, delete on public.discount_targets to authenticated;
grant select, insert, update, delete on public.coupons to authenticated;
grant select, insert, update, delete on public.coupon_targets to authenticated;
grant select, insert, update, delete on public.product_price_comparisons to authenticated;
grant select, insert, update, delete on public.delivery_zones to authenticated;
grant select, update on public.store_settings to authenticated;
grant select, insert, update on public.revenue_entries to authenticated;
grant select, insert, update on public.image_upload_sessions to authenticated;
grant select, insert, update on public.image_cleanup_jobs to authenticated;
grant select, insert on public.admin_audit_logs to authenticated;

-- admin_profiles: active admin can read own profile (and other active profiles via is_admin)
create policy "admin_profiles_select_own"
on public.admin_profiles for select
to authenticated
using ((select auth.uid()) = id and is_active = true);

-- categories: public reads active, active admin manages all
create policy "categories_public_select"
on public.categories for select
to anon, authenticated
using (is_active = true);

create policy "categories_admin_all"
on public.categories for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- products: public reads published, active admin manages all
create policy "products_public_select"
on public.products for select
to anon, authenticated
using (status = 'published');

create policy "products_admin_all"
on public.products for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- product_variants: public reads active variants of published products
create policy "product_variants_public_select"
on public.product_variants for select
to anon, authenticated
using (
  is_active = true
  and exists (
    select 1 from public.products p
    where p.id = product_variants.product_id
      and p.status = 'published'
  )
);

create policy "product_variants_admin_all"
on public.product_variants for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- product_images: public reads images of published products
create policy "product_images_public_select"
on public.product_images for select
to anon, authenticated
using (
  exists (
    select 1 from public.products p
    where p.id = product_images.product_id
      and p.status = 'published'
  )
);

create policy "product_images_admin_all"
on public.product_images for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- stock_movements: admin-only read/insert (immutable)
create policy "stock_movements_admin_select"
on public.stock_movements for select
to authenticated
using (public.is_admin());

create policy "stock_movements_admin_insert"
on public.stock_movements for insert
to authenticated
with check (public.is_admin());

-- combo_components: public reads components of published combos
create policy "combo_components_public_select"
on public.combo_components for select
to anon, authenticated
using (
  exists (
    select 1
    from public.product_variants pv
    join public.products p on p.id = pv.product_id
    where pv.id = combo_components.combo_variant_id
      and p.status = 'published'
  )
);

create policy "combo_components_admin_all"
on public.combo_components for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- discount_campaigns & discount_targets: public reads active campaigns in window
create policy "discount_campaigns_public_select"
on public.discount_campaigns for select
to anon, authenticated
using (is_active = true and now() between starts_at and ends_at);

create policy "discount_campaigns_admin_all"
on public.discount_campaigns for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "discount_targets_public_select"
on public.discount_targets for select
to anon, authenticated
using (
  exists (
    select 1 from public.discount_campaigns dc
    where dc.id = discount_targets.discount_id
      and dc.is_active = true
      and now() between dc.starts_at and dc.ends_at
  )
);

create policy "discount_targets_admin_all"
on public.discount_targets for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- coupons & coupon_targets: public reads only public active coupons
create policy "coupons_public_select"
on public.coupons for select
to anon, authenticated
using (is_active = true and is_public = true and now() between starts_at and ends_at);

create policy "coupons_admin_all"
on public.coupons for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "coupon_targets_public_select"
on public.coupon_targets for select
to anon, authenticated
using (
  exists (
    select 1 from public.coupons c
    where c.id = coupon_targets.coupon_id
      and c.is_active = true
      and c.is_public = true
      and now() between c.starts_at and c.ends_at
  )
);

create policy "coupon_targets_admin_all"
on public.coupon_targets for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- product_price_comparisons: public reads active comparisons of published products
create policy "comparisons_public_select"
on public.product_price_comparisons for select
to anon, authenticated
using (
  is_active = true
  and exists (
    select 1 from public.products p
    where p.id = product_price_comparisons.product_id
      and p.status = 'published'
  )
);

create policy "comparisons_admin_all"
on public.product_price_comparisons for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- delivery_zones: public reads active zones
create policy "delivery_zones_public_select"
on public.delivery_zones for select
to anon, authenticated
using (is_active = true);

create policy "delivery_zones_admin_all"
on public.delivery_zones for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- store_settings: public reads safe columns (via column grant), active admin reads/updates all
create policy "store_settings_public_select"
on public.store_settings for select
to anon, authenticated
using (id = 1);

create policy "store_settings_admin_update"
on public.store_settings for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- revenue_entries: admin only
create policy "revenue_entries_admin_select"
on public.revenue_entries for select
to authenticated
using (public.is_admin());

create policy "revenue_entries_admin_insert"
on public.revenue_entries for insert
to authenticated
with check (public.is_admin());

create policy "revenue_entries_admin_update"
on public.revenue_entries for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- image_upload_sessions: admin only
create policy "image_upload_sessions_admin_all"
on public.image_upload_sessions for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- image_cleanup_jobs: admin only
create policy "image_cleanup_jobs_admin_all"
on public.image_cleanup_jobs for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- admin_audit_logs: admin only (append-only)
create policy "admin_audit_logs_admin_select"
on public.admin_audit_logs for select
to authenticated
using (public.is_admin());

create policy "admin_audit_logs_admin_insert"
on public.admin_audit_logs for insert
to authenticated
with check (public.is_admin());
