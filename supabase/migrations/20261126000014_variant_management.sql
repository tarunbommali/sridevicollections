-- Keep existing duplicates editable so an admin can rename or remove them.
create index idx_product_variants_active_name
  on public.product_variants (product_id, lower(btrim(name))) where is_active;

create function public.check_variant_changes()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  v_product public.products%rowtype;
  v_check_name boolean := true;
begin
  select * into v_product from public.products where id = new.product_id for update;
  if tg_op = 'UPDATE' then
    v_check_name := not old.is_active or old.product_id <> new.product_id
      or lower(btrim(old.name)) <> lower(btrim(new.name));
    if old.is_active and not new.is_active then
      if exists (select 1 from public.combo_components where component_variant_id = old.id) then
        raise exception 'Remove this variant from its combos before removing it.' using errcode = '23514';
      end if;
      if v_product.status = 'published' and not exists (
        select 1 from public.product_variants
        where product_id = new.product_id and is_active and id <> new.id
      ) then
        raise exception 'Unpublish the product before removing its last active variant.' using errcode = '23514';
      end if;
    end if;
  end if;
  if new.is_active and v_check_name and exists (
    select 1 from public.product_variants
    where product_id = new.product_id and is_active and id <> new.id
      and lower(btrim(name)) = lower(btrim(new.name))
  ) then
    raise exception 'An active variant with this name already exists for this product.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_check_variant_changes
before insert or update of name, product_id, is_active on public.product_variants
for each row execute function public.check_variant_changes();

create function public.check_product_publish()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if old.status = 'archived' then
    raise exception 'Restore the product to draft before publishing.' using errcode = '23514';
  end if;
  if not exists (select 1 from public.product_variants where product_id = new.id and is_active) or exists (
    select 1 from public.product_variants where product_id = new.id and is_active
      and (selling_price is null or (new.type <> 'combo' and stock_quantity is null)
        or (new.requires_expiry and expiry_date is null))
  ) then
    raise exception 'Every active variant needs a price, verified stock and any required expiry date.' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.product_variants where product_id = new.id and is_active
    group by lower(btrim(name)) having count(*) > 1
  ) then
    raise exception 'Rename or remove duplicate variant names before publishing.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_check_product_publish before update of status on public.products
for each row when (new.status = 'published' and old.status is distinct from new.status)
execute function public.check_product_publish();

create function public.update_admin_variant(p_variant_id uuid, p_patch jsonb)
returns public.product_variants
language plpgsql security invoker set search_path = ''
as $$
declare
  v_current public.product_variants%rowtype;
  v_next public.product_variants%rowtype;
  v_product public.products%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;
  select p.* into v_product from public.products p join public.product_variants v on v.product_id = p.id
  where v.id = p_variant_id for update of p;
  select * into v_current from public.product_variants where id = p_variant_id for update;
  if not found then
    raise exception 'Variant not found.' using errcode = 'P0002';
  end if;
  v_next := jsonb_populate_record(v_current, p_patch);
  if v_next.stock_quantity is distinct from v_current.stock_quantity and
     (v_next.stock_quantity is null or v_product.type = 'combo') then
    raise exception 'Enter a verified stock quantity for a standard variant.' using errcode = '23514';
  end if;
  if v_next.is_active and v_product.status = 'published' and (
    v_next.selling_price is null or (v_product.type <> 'combo' and v_next.stock_quantity is null)
    or (v_product.requires_expiry and v_next.expiry_date is null)
  ) then
    raise exception 'Published variants need a price, verified stock and any required expiry date.' using errcode = '23514';
  end if;
  if v_next.is_default and not v_current.is_default then
    update public.product_variants set is_default = false
    where product_id = v_current.product_id and id <> v_current.id and is_default;
  end if;
  update public.product_variants set
    sku = v_next.sku, name = v_next.name, attributes = v_next.attributes,
    selling_price = v_next.selling_price, purchase_cost = v_next.purchase_cost,
    original_price = v_next.original_price, stock_quantity = v_next.stock_quantity,
    selling_unit = v_next.selling_unit, units_per_pack = v_next.units_per_pack,
    low_stock_threshold = v_next.low_stock_threshold, expiry_date = v_next.expiry_date,
    is_default = v_next.is_active and v_next.is_default, is_active = v_next.is_active
  where id = p_variant_id returning * into v_next;
  if v_next.stock_quantity is distinct from v_current.stock_quantity then
    insert into public.stock_movements (
      variant_id, operation_id, previous_quantity, quantity_change, new_quantity,
      reason, unit_purchase_cost, category_id_snapshot, notes, performed_by
    ) values (
      v_next.id, gen_random_uuid(), v_current.stock_quantity,
      v_next.stock_quantity - coalesce(v_current.stock_quantity, 0), v_next.stock_quantity,
      case when v_current.stock_quantity is null then 'initial_stock'::public.stock_reason
           else 'correction'::public.stock_reason end,
      v_next.purchase_cost, v_product.category_id, 'Product variant editor', auth.uid()
    );
  end if;
  return v_next;
end;
$$;

revoke all on function public.update_admin_variant(uuid, jsonb) from public, anon;
grant execute on function public.update_admin_variant(uuid, jsonb) to authenticated;
