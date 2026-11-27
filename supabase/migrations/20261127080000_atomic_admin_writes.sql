-- Atomic admin writes for combo component replacement, variant creation with default switch, and image primary updates.

create or replace function public.replace_combo_components(
  p_combo_variant_id uuid,
  p_components jsonb
)
returns setof public.combo_components
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_combo_type public.product_type;
  v_item jsonb;
  v_component_id uuid;
  v_quantity integer;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;

  if jsonb_typeof(p_components) <> 'array' or jsonb_array_length(p_components) = 0 then
    raise exception 'Combo must contain at least one component.' using errcode = '22023';
  end if;

  select p.type
  into v_combo_type
  from public.product_variants pv
  join public.products p on p.id = pv.product_id
  where pv.id = p_combo_variant_id
  for update of pv;

  if not found then
    raise exception 'Combo variant not found.' using errcode = 'P0002';
  end if;

  if v_combo_type <> 'combo' then
    raise exception 'Variant is not a combo product.' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_components)
  loop
    v_component_id := (v_item->>'component_variant_id')::uuid;
    v_quantity := (v_item->>'quantity_required')::integer;
    if v_component_id = p_combo_variant_id then
      raise exception 'A combo cannot reference itself.' using errcode = '22023';
    end if;
    if v_quantity is null or v_quantity <= 0 then
      raise exception 'Component quantity_required must be positive.' using errcode = '22023';
    end if;
  end loop;

  delete from public.combo_components
  where combo_variant_id = p_combo_variant_id;

  return query
  insert into public.combo_components (combo_variant_id, component_variant_id, quantity_required)
  select
    p_combo_variant_id,
    (elem->>'component_variant_id')::uuid,
    (elem->>'quantity_required')::integer
  from jsonb_array_elements(p_components) as elem
  returning *;
end;
$$;

revoke all on function public.replace_combo_components(uuid, jsonb) from public, anon;
grant execute on function public.replace_combo_components(uuid, jsonb) to authenticated;

create or replace function public.create_admin_variant(
  p_product_id uuid,
  p_variant jsonb
)
returns public.product_variants
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_product public.products%rowtype;
  v_is_default boolean := coalesce((p_variant->>'is_default')::boolean, false);
  v_is_active boolean := coalesce((p_variant->>'is_active')::boolean, true);
  v_stock_quantity integer := case
    when p_variant ? 'stock_quantity' and p_variant->>'stock_quantity' is not null
      then (p_variant->>'stock_quantity')::integer
    else null
  end;
  v_selling_price integer := case
    when p_variant ? 'selling_price' and p_variant->>'selling_price' is not null
      then (p_variant->>'selling_price')::integer
    else null
  end;
  v_expiry_date date := case
    when p_variant ? 'expiry_date' and nullif(btrim(p_variant->>'expiry_date'), '') is not null
      then (p_variant->>'expiry_date')::date
    else null
  end;
  v_inserted public.product_variants%rowtype;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Product not found.' using errcode = 'P0002';
  end if;

  if v_product.status = 'published' and v_is_active and (
    v_selling_price is null
    or (v_product.type <> 'combo' and v_stock_quantity is null)
    or (v_product.requires_expiry and v_expiry_date is null)
  ) then
    raise exception 'Published variants need verified stock and any required expiry date.' using errcode = '23514';
  end if;

  if v_is_default and v_is_active then
    update public.product_variants
    set is_default = false
    where product_id = p_product_id
      and is_default = true;
  end if;

  insert into public.product_variants (
    product_id,
    sku,
    name,
    attributes,
    selling_price,
    purchase_cost,
    original_price,
    stock_quantity,
    selling_unit,
    units_per_pack,
    low_stock_threshold,
    expiry_date,
    is_default,
    is_active
  )
  values (
    p_product_id,
    p_variant->>'sku',
    p_variant->>'name',
    coalesce(p_variant->'attributes', '{}'::jsonb),
    v_selling_price,
    case when p_variant ? 'purchase_cost' and p_variant->>'purchase_cost' is not null
      then (p_variant->>'purchase_cost')::integer else null end,
    case when p_variant ? 'original_price' and p_variant->>'original_price' is not null
      then (p_variant->>'original_price')::integer else null end,
    v_stock_quantity,
    coalesce((p_variant->>'selling_unit')::public.selling_unit, 'piece'::public.selling_unit),
    coalesce((p_variant->>'units_per_pack')::integer, 1),
    coalesce((p_variant->>'low_stock_threshold')::integer, 5),
    v_expiry_date,
    v_is_default and v_is_active,
    v_is_active
  )
  returning * into v_inserted;

  return v_inserted;
end;
$$;

revoke all on function public.create_admin_variant(uuid, jsonb) from public, anon;
grant execute on function public.create_admin_variant(uuid, jsonb) to authenticated;

create or replace function public.update_product_image(
  p_image_id uuid,
  p_patch jsonb
)
returns public.product_images
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current public.product_images%rowtype;
  v_updated public.product_images%rowtype;
  v_is_primary boolean;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;

  select * into v_current
  from public.product_images
  where id = p_image_id
  for update;

  if not found then
    raise exception 'Image not found.' using errcode = 'P0002';
  end if;

  perform 1
  from public.products
  where id = v_current.product_id
  for update;

  v_is_primary := case
    when p_patch ? 'is_primary' and p_patch->>'is_primary' is not null
      then (p_patch->>'is_primary')::boolean
    else v_current.is_primary
  end;

  if v_is_primary and not v_current.is_primary then
    update public.product_images
    set is_primary = false
    where product_id = v_current.product_id
      and id <> p_image_id
      and is_primary = true;
  end if;

  update public.product_images
  set
    is_primary = v_is_primary,
    variant_id = case
      when p_patch ? 'variant_id' then nullif(p_patch->>'variant_id', '')::uuid
      else v_current.variant_id
    end,
    alt_text = case
      when p_patch ? 'alt_text' then p_patch->>'alt_text'
      else v_current.alt_text
    end
  where id = p_image_id
  returning * into v_updated;

  return v_updated;
end;
$$;

revoke all on function public.update_product_image(uuid, jsonb) from public, anon;
grant execute on function public.update_product_image(uuid, jsonb) to authenticated;
