-- Phase 2: Security helper functions, safe public projections, and foundational RPCs

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_profiles ap
    where ap.id = (select auth.uid())
      and ap.is_active = true
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.generate_product_sku(p_prefix text default 'SLC')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean_prefix text;
  v_candidate text;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: active admin required' using errcode = '42501';
  end if;

  v_clean_prefix := upper(regexp_replace(coalesce(p_prefix, 'SLC'), '[^A-Za-z0-9]', '', 'g'));
  if length(v_clean_prefix) = 0 then
    v_clean_prefix := 'SLC';
  end if;

  v_candidate := left(v_clean_prefix, 6) || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  return v_candidate;
end;
$$;

revoke all on function public.generate_product_sku(text) from public;
grant execute on function public.generate_product_sku(text) to authenticated;

create or replace function public.get_combo_stock(p_combo_variant_id uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when count(*) = 0 then 0
    when bool_or(pv.stock_quantity is null or pv.is_active = false) then 0
    else coalesce(min(floor(pv.stock_quantity::numeric / cc.quantity_required)::integer), 0)
  end
  from public.combo_components cc
  join public.product_variants pv on pv.id = cc.component_variant_id
  where cc.combo_variant_id = p_combo_variant_id;
$$;

revoke all on function public.get_combo_stock(uuid) from public;
grant execute on function public.get_combo_stock(uuid) to anon, authenticated;

-- Safe public views (security_invoker = true so RLS and column grants apply)
create or replace view public.public_store_settings
with (security_invoker = true)
as
select
  store_name,
  address,
  contact_number,
  whatsapp_number,
  opening_hours,
  ordering_enabled,
  home_delivery_enabled,
  pickup_enabled,
  default_language
from public.store_settings
where id = 1;

create or replace view public.public_product_variants
with (security_invoker = true)
as
select
  pv.id,
  pv.product_id,
  pv.sku,
  pv.name,
  pv.attributes,
  pv.selling_price,
  pv.original_price,
  pv.stock_quantity,
  pv.selling_unit,
  pv.units_per_pack,
  pv.low_stock_threshold,
  pv.expiry_date,
  pv.is_default,
  pv.is_active
from public.product_variants pv
join public.products p on p.id = pv.product_id
where p.status = 'published'
  and pv.is_active = true;
