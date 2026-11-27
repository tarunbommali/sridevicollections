-- Anonymous storefront reads retain their existing column grants.
-- The authenticated role also has full column access for admin workflows,
-- so its reads of these base tables must require an active admin profile.
alter policy product_variants_public_select on public.product_variants to anon;
alter policy store_settings_public_select on public.store_settings to anon;

create policy store_settings_admin_select
on public.store_settings for select
to authenticated
using ((select public.is_admin()));
