-- Phase 5: Atomic stock adjustment, combo sale RPCs, and no-nested-combo constraint

-- Prevent nested combos: combo_variant_id must belong to a 'combo' product,
-- and component_variant_id must belong to a 'standard' product.
create or replace function public.enforce_combo_component_types()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_combo_type public.product_type;
  v_component_type public.product_type;
begin
  select p.type into v_combo_type
  from public.product_variants pv
  join public.products p on p.id = pv.product_id
  where pv.id = new.combo_variant_id;

  if v_combo_type is distinct from 'combo' then
    raise exception 'Parent variant must belong to a combo product' using errcode = '22000';
  end if;

  select p.type into v_component_type
  from public.product_variants pv
  join public.products p on p.id = pv.product_id
  where pv.id = new.component_variant_id;

  if v_component_type is distinct from 'standard' then
    raise exception 'Nested combos are not allowed; component must be a standard product' using errcode = '22000';
  end if;

  return new;
end;
$$;

create trigger trg_combo_components_enforce_types
before insert or update on public.combo_components
for each row execute function public.enforce_combo_component_types();

-- Atomic, idempotent stock adjustment for a single standard variant
create or replace function public.adjust_stock(
  p_operation_id uuid,
  p_variant_id uuid,
  p_reason public.stock_reason,
  p_quantity_change integer,
  p_notes text default null
)
returns public.stock_movements
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid;
  v_existing public.stock_movements;
  v_variant public.product_variants;
  v_product public.products;
  v_prev_qty integer;
  v_new_qty integer;
  v_movement public.stock_movements;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: active admin required' using errcode = '42501';
  end if;

  v_admin_id := (select auth.uid());

  -- Lock variant row first in deterministic manner
  select *
  into v_variant
  from public.product_variants
  where id = p_variant_id
  for update;

  if not found then
    raise exception 'Variant not found' using errcode = 'P0002';
  end if;

  select *
  into v_product
  from public.products
  where id = v_variant.product_id;

  if v_product.type = 'combo' then
    raise exception 'Combo stock is derived from component variants; use sell_combo for combo sales' using errcode = '22000';
  end if;

  -- Idempotency check
  select *
  into v_existing
  from public.stock_movements
  where operation_id = p_operation_id
    and variant_id = p_variant_id;

  if found then
    if v_existing.reason <> p_reason or v_existing.quantity_change <> p_quantity_change then
      raise exception 'Idempotency conflict: operation_id already used with different payload' using errcode = '23505';
    end if;
    return v_existing;
  end if;

  if p_quantity_change = 0 then
    raise exception 'quantity_change cannot be zero' using errcode = '22000';
  end if;

  v_prev_qty := v_variant.stock_quantity;
  if v_prev_qty is null then
    if p_reason <> 'initial_stock' or p_quantity_change < 0 then
      raise exception 'Unknown stock must be initialized with initial_stock before deductions' using errcode = '22000';
    end if;
    v_new_qty := p_quantity_change;
  else
    v_new_qty := v_prev_qty + p_quantity_change;
  end if;

  if v_new_qty < 0 then
    raise exception 'Insufficient stock: available %, requested change %', coalesce(v_prev_qty, 0), p_quantity_change using errcode = '22000';
  end if;

  update public.product_variants
  set stock_quantity = v_new_qty
  where id = p_variant_id;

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
    notes,
    performed_by
  )
  values (
    p_variant_id,
    p_operation_id,
    v_prev_qty,
    p_quantity_change,
    v_new_qty,
    p_reason,
    case when p_reason = 'sold' then v_variant.selling_price else null end,
    case when p_reason = 'sold' then (abs(p_quantity_change)::bigint * v_variant.selling_price::bigint) else null end,
    v_variant.purchase_cost,
    v_product.category_id,
    p_notes,
    v_admin_id
  )
  returning * into v_movement;

  return v_movement;
end;
$$;

revoke all on function public.adjust_stock(uuid, uuid, public.stock_reason, integer, text) from public;
grant execute on function public.adjust_stock(uuid, uuid, public.stock_reason, integer, text) to authenticated;

-- Atomic, all-or-nothing combo sale deduction (locks component rows in deterministic UUID order)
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
      pv.name as variant_name,
      p.category_id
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

revoke all on function public.sell_combo(uuid, uuid, integer, text) from public;
grant execute on function public.sell_combo(uuid, uuid, integer, text) to authenticated;
