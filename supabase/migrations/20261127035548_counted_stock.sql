-- Record a counted quantity using the same row lock and ledger as delta adjustments.
create function public.set_counted_stock(
  p_operation_id uuid,
  p_variant_id uuid,
  p_expected_quantity integer,
  p_quantity integer,
  p_notes text default null
)
returns public.stock_movements
language plpgsql security invoker set search_path = ''
as $$
declare
  v_variant public.product_variants;
  v_product public.products;
  v_movement public.stock_movements;
  v_admin uuid := auth.uid();
  v_reason public.stock_reason := case when p_expected_quantity is null
    then 'initial_stock'::public.stock_reason else 'correction'::public.stock_reason end;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'Active administrator required.' using errcode = '42501';
  end if;
  if p_operation_id is null or p_quantity is null or p_quantity < 0
     or p_expected_quantity < 0 or length(p_notes) > 500 then
    raise exception 'Enter a valid counted quantity and notes.' using errcode = '22000';
  end if;

  select * into v_variant from public.product_variants
  where id = p_variant_id for update;
  if not found then
    raise exception 'Variant not found.' using errcode = 'P0002';
  end if;
  select * into v_movement from public.stock_movements
  where operation_id = p_operation_id and variant_id = p_variant_id;
  if found then
    if v_movement.reason <> v_reason or v_movement.new_quantity <> p_quantity
       or v_movement.previous_quantity is distinct from p_expected_quantity
       or v_movement.notes is distinct from p_notes or v_movement.performed_by is distinct from v_admin then
      raise exception 'This operation was already used for a different adjustment.' using errcode = '23505';
    end if;
    return v_movement;
  end if;

  select * into v_product from public.products where id = v_variant.product_id;
  if not v_variant.is_active or v_product.status = 'archived' then
    raise exception 'This variant is no longer available.' using errcode = 'P0002';
  end if;
  if v_product.type = 'combo' then
    raise exception 'Adjust stock on the individual products in this combo.' using errcode = '22000';
  end if;
  if v_variant.stock_quantity is distinct from p_expected_quantity then
    raise exception 'Stock changed since you opened this item. Reopen it to review the current quantity.' using errcode = '40001';
  end if;
  if p_quantity = p_expected_quantity then
    raise exception 'Enter a quantity different from the current stock.' using errcode = '22000';
  end if;

  update public.product_variants set stock_quantity = p_quantity where id = p_variant_id;
  insert into public.stock_movements (
    variant_id, operation_id, previous_quantity, quantity_change, new_quantity,
    reason, unit_purchase_cost, category_id_snapshot, notes, performed_by
  ) values (
    p_variant_id, p_operation_id, p_expected_quantity, p_quantity - coalesce(p_expected_quantity, 0),
    p_quantity, v_reason, v_variant.purchase_cost, v_product.category_id, p_notes, v_admin
  ) returning * into v_movement;
  return v_movement;
end;
$$;

revoke all on function public.set_counted_stock(uuid, uuid, integer, integer, text) from public, anon;
grant execute on function public.set_counted_stock(uuid, uuid, integer, integer, text) to authenticated;
