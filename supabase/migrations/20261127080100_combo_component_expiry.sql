-- Enforce component active status and IST expiry in get_combo_stock and sell_combo.

create or replace function public.get_combo_stock(p_combo_variant_id uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when count(*) = 0 then 0
    when bool_or(
      pv.stock_quantity is null
      or pv.is_active = false
      or (p.requires_expiry and (pv.expiry_date is null or pv.expiry_date <= (now() at time zone 'Asia/Kolkata')::date))
    ) then 0
    else coalesce(min(floor(pv.stock_quantity::numeric / cc.quantity_required)::integer), 0)
  end
  from public.combo_components cc
  join public.product_variants pv on pv.id = cc.component_variant_id
  join public.products p on p.id = pv.product_id
  where cc.combo_variant_id = p_combo_variant_id;
$$;

create or replace function public.sell_combo(
  p_operation_id uuid,
  p_combo_variant_id uuid,
  p_quantity integer,
  p_notes text default null
)
returns setof public.stock_movements
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid;
  v_combo_variant public.product_variants;
  v_combo_product public.products;
  v_component record;
  v_existing public.stock_movements;
  v_deduct integer;
  v_new_qty integer;
  v_movement public.stock_movements;
  v_has_components boolean := false;
  v_today_ist date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: active admin required' using errcode = '42501';
  end if;

  if p_quantity <= 0 then
    raise exception 'Combo sale quantity must be positive' using errcode = '22000';
  end if;

  v_admin_id := (select auth.uid());

  select * into v_combo_variant
  from public.product_variants
  where id = p_combo_variant_id;

  if not found then
    raise exception 'Combo variant not found' using errcode = 'P0002';
  end if;

  select * into v_combo_product
  from public.products
  where id = v_combo_variant.product_id;

  if v_combo_product.type <> 'combo' then
    raise exception 'Variant is not a combo product' using errcode = '22000';
  end if;

  -- Lock all component variant rows in deterministic UUID order to prevent deadlocks
  for v_component in
    select
      cc.component_variant_id,
      cc.quantity_required,
      pv.stock_quantity,
      pv.purchase_cost,
      pv.is_active,
      pv.expiry_date,
      pv.name as variant_name,
      p.category_id,
      p.requires_expiry
    from public.combo_components cc
    join public.product_variants pv on pv.id = cc.component_variant_id
    join public.products p on p.id = pv.product_id
    where cc.combo_variant_id = p_combo_variant_id
    order by cc.component_variant_id asc
    for update of pv
  loop
    v_has_components := true;
    v_deduct := v_component.quantity_required * p_quantity;

    -- Check idempotency
    select * into v_existing
    from public.stock_movements
    where operation_id = p_operation_id
      and variant_id = v_component.component_variant_id;

    if found then
      if v_existing.reason <> 'sold'
        or v_existing.quantity_change <> (-v_deduct)
        or v_existing.combo_variant_id is distinct from p_combo_variant_id then
        raise exception 'Idempotency conflict on combo sale' using errcode = '23505';
      end if;
      return next v_existing;
      continue;
    end if;

    if not v_component.is_active then
      raise exception 'Component "%" is inactive', v_component.variant_name using errcode = '22000';
    end if;

    if v_component.requires_expiry and (v_component.expiry_date is null or v_component.expiry_date <= v_today_ist) then
      raise exception 'Component "%" has expired', v_component.variant_name using errcode = '22000';
    end if;

    if v_component.stock_quantity is null or v_component.stock_quantity < v_deduct then
      raise exception 'Insufficient component stock for "%" (available: %, required: %)',
        v_component.variant_name, coalesce(v_component.stock_quantity, 0), v_deduct
        using errcode = '22000';
    end if;

    v_new_qty := v_component.stock_quantity - v_deduct;

    update public.product_variants
    set stock_quantity = v_new_qty
    where id = v_component.component_variant_id;

    insert into public.stock_movements (
      variant_id,
      operation_id,
      previous_quantity,
      quantity_change,
      new_quantity,
      reason,
      unit_sale_price,
      sale_amount,
      unit_purchase_cost,
      category_id_snapshot,
      combo_variant_id,
      notes,
      performed_by
    )
    values (
      v_component.component_variant_id,
      p_operation_id,
      v_component.stock_quantity,
      -v_deduct,
      v_new_qty,
      'sold',
      null,
      null,
      v_component.purchase_cost,
      v_component.category_id,
      p_combo_variant_id,
      p_notes,
      v_admin_id
    )
    returning * into v_movement;

    return next v_movement;
  end loop;

  if not v_has_components then
    raise exception 'Combo has no components configured' using errcode = '22000';
  end if;

  return;
end;
$$;
