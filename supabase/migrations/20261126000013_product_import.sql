-- Imported drafts can have an unknown selling price until it is verified.
alter table public.product_variants alter column selling_price drop not null;
alter table public.product_variants add column import_image_filename text
  check (char_length(import_image_filename) between 1 and 255);

create index idx_products_import_sku on public.products (upper(sku));
create index idx_product_variants_import_sku on public.product_variants (upper(sku));
create index idx_categories_import_name on public.categories (lower(btrim(name)));

create or replace function public.import_products(
  p_rows jsonb,
  p_operation_id uuid,
  p_commit boolean
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_row jsonb;
  v_product public.products%rowtype;
  v_product_next public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_variant_next public.product_variants%rowtype;
  v_category uuid;
  v_category_count integer;
  v_new_product boolean;
  v_changed boolean;
  v_new_stock integer;
  v_action text;
  v_message text;
  v_results jsonb := '[]'::jsonb;
  v_errors boolean := false;
  v_movements integer := 0;
  v_replay jsonb;
  v_hash text;
  v_published jsonb := '{}'::jsonb;
  v_check record;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;
  if p_operation_id is null or p_commit is null or jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'Invalid import request' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'Import must contain 1–500 rows' using errcode = '22023';
  end if;

  v_hash := encode(sha256(convert_to(p_rows::text, 'UTF8')), 'hex');
  if p_commit then
    perform pg_advisory_xact_lock(hashtextextended('public.import_products', 0));
    select new_values into v_replay
    from public.admin_audit_logs
    where admin_id = v_admin and id = p_operation_id and action = 'product_import';
    if found then
      if v_replay->>'hash' is distinct from v_hash then
        raise exception 'Operation ID already used for a different import' using errcode = '23505';
      end if;
      return v_replay->'result';
    end if;
  end if;

  -- Run the same constraints and matching logic for preview and commit.
  -- The outer subtransaction rolls back every write for preview or any invalid row.
  begin
    for v_row in
      select value from jsonb_array_elements(p_rows) with ordinality
      order by value->>'sku', ordinality
    loop
      if jsonb_array_length(coalesce(v_row->'errors', '[]'::jsonb)) > 0 then
        v_errors := true;
        v_results := v_results || jsonb_build_object(
          'rowNumber', (v_row->>'rowNumber')::integer, 'action', 'error', 'errors', v_row->'errors'
        );
        continue;
      end if;

      begin
        if coalesce(v_row->>'sku', '') !~ '^[A-Z0-9-]{2,40}$'
          or (v_row ? 'variant_sku' and v_row->>'variant_sku' !~ '^[A-Z0-9-]{2,40}$') then
          raise exception 'Invalid product or variant SKU.' using errcode = 'P0001';
        end if;
        select * into strict v_product from public.products
        where upper(sku) = v_row->>'sku' for update;
        v_new_product := false;
      exception
        when no_data_found then
          v_product := null;
          v_new_product := true;
        when too_many_rows then
          v_product := null;
          v_new_product := false;
      end;

      begin
        if v_product.id is null and not v_new_product then
          raise exception 'Product SKU matches more than one existing product.' using errcode = 'P0001';
        end if;
        v_category := v_product.category_id;
        if v_row ? 'category' then
          select count(*), (array_agg(id))[1] into v_category_count, v_category
          from public.categories where lower(btrim(name)) = lower(v_row->>'category');
          if v_category_count <> 1 then
            raise exception 'Category must match exactly one existing category name.' using errcode = 'P0001';
          end if;
        end if;

        v_product_next := jsonb_populate_record(v_product, v_row - 'sku' - 'status' - 'slug');
        v_product_next.category_id := v_category;
        v_changed := false;
        if v_new_product then
          if coalesce(length(v_product_next.name), 0) < 2 or v_category is null then
            raise exception 'New products require a name and category.' using errcode = 'P0001';
          end if;
          insert into public.products (
            sku, name, slug, category_id, brand, description, requires_expiry,
            is_featured, is_clearance, is_best_deal, status, created_by, updated_by
          ) values (
            v_row->>'sku', v_product_next.name, v_row->>'slug', v_category,
            v_product_next.brand, v_product_next.description,
            coalesce(v_product_next.requires_expiry, false), coalesce(v_product_next.is_featured, false),
            coalesce(v_product_next.is_clearance, false), coalesce(v_product_next.is_best_deal, false),
            'draft', v_admin, v_admin
          ) returning * into v_product;
        elsif v_product_next is distinct from v_product then
          update public.products set
            name = v_product_next.name, category_id = v_category,
            brand = v_product_next.brand, description = v_product_next.description,
            requires_expiry = v_product_next.requires_expiry, is_featured = v_product_next.is_featured,
            is_clearance = v_product_next.is_clearance, is_best_deal = v_product_next.is_best_deal,
            updated_by = v_admin
          where id = v_product.id returning * into v_product;
          v_changed := true;
        end if;

        if v_product.status = 'published' then
          v_published := v_published || jsonb_build_object(v_product.id::text, (v_row->>'rowNumber')::integer);
        end if;
        if not (v_row ? 'variant_sku') then
          v_results := v_results || jsonb_build_object(
            'rowNumber', (v_row->>'rowNumber')::integer,
            'action', case when v_new_product then 'create_draft' when v_changed then 'update' else 'skipped' end,
            'errors', '[]'::jsonb
          );
          continue;
        end if;

        v_variant := null;
        begin
          select * into strict v_variant from public.product_variants
          where upper(sku) = v_row->>'variant_sku' for update;
        exception
          when no_data_found then v_variant := null;
          when too_many_rows then
            raise exception 'Variant SKU matches more than one existing variant.' using errcode = 'P0001';
        end;

        if v_variant.id is not null and v_variant.product_id <> v_product.id then
          raise exception 'Variant SKU belongs to a different product.' using errcode = 'P0001';
        end if;
        if v_product.type = 'combo' and (v_row ? 'stock_quantity' or v_variant.id is null) then
          raise exception 'Combo variants and their stock must be managed on the product editor.' using errcode = 'P0001';
        end if;
        if v_row->>'selling_unit' = 'combo' and v_product.type <> 'combo' then
          raise exception 'A standard product cannot use the combo selling unit.' using errcode = 'P0001';
        end if;

        v_variant_next := jsonb_populate_record(v_variant, v_row - 'sku' - 'name' - 'import_image_filename');
        v_variant_next.name := coalesce(v_row->>'variant_name', v_variant.name, 'Standard');
        v_variant_next.import_image_filename := coalesce(v_row->>'image_filename', v_variant.import_image_filename);
        if v_row ? 'original_price' and (
          v_variant.selling_price is null or v_variant.selling_price = v_variant.original_price
        ) then
          v_variant_next.selling_price := v_variant_next.original_price;
        end if;
        v_new_stock := v_variant_next.stock_quantity;
        v_variant_next.stock_quantity := v_variant.stock_quantity;

        if v_variant.id is null then
          insert into public.product_variants (
            product_id, sku, name, selling_unit, units_per_pack, purchase_cost,
            original_price, selling_price, low_stock_threshold, expiry_date, import_image_filename, is_default
          ) values (
            v_product.id, v_row->>'variant_sku', v_variant_next.name,
            coalesce(v_variant_next.selling_unit, 'piece'), coalesce(v_variant_next.units_per_pack, 1),
            v_variant_next.purchase_cost, v_variant_next.original_price, v_variant_next.selling_price,
            coalesce(v_variant_next.low_stock_threshold, 3), v_variant_next.expiry_date, v_variant_next.import_image_filename,
            not exists (select 1 from public.product_variants where product_id = v_product.id)
          ) returning * into v_variant;
          v_changed := true;
        elsif v_variant_next is distinct from v_variant then
          update public.product_variants set
            name = v_variant_next.name, selling_unit = v_variant_next.selling_unit,
            units_per_pack = v_variant_next.units_per_pack, purchase_cost = v_variant_next.purchase_cost,
            original_price = v_variant_next.original_price, selling_price = v_variant_next.selling_price,
            low_stock_threshold = v_variant_next.low_stock_threshold, expiry_date = v_variant_next.expiry_date,
            import_image_filename = v_variant_next.import_image_filename
          where id = v_variant.id returning * into v_variant;
          v_changed := true;
        end if;

        if v_new_stock is distinct from v_variant.stock_quantity then
          update public.product_variants set stock_quantity = v_new_stock where id = v_variant.id;
          insert into public.stock_movements (
            variant_id, operation_id, previous_quantity, quantity_change, new_quantity,
            reason, unit_purchase_cost, category_id_snapshot, notes, performed_by
          ) values (
            v_variant.id, p_operation_id, v_variant.stock_quantity,
            v_new_stock - coalesce(v_variant.stock_quantity, 0), v_new_stock,
            case when v_variant.stock_quantity is null then 'initial_stock'::public.stock_reason
                 else 'correction'::public.stock_reason end,
            v_variant.purchase_cost, v_product.category_id, 'Bulk product import', v_admin
          );
          v_movements := v_movements + 1;
          v_changed := true;
        end if;

        v_action := case when v_new_product then 'create_draft'
                         when v_changed then 'update' else 'skipped' end;
        v_results := v_results || jsonb_build_object(
          'rowNumber', (v_row->>'rowNumber')::integer, 'action', v_action, 'errors', '[]'::jsonb
        );
      exception
        when raise_exception or data_exception or integrity_constraint_violation then
          v_errors := true;
          v_message := case
            when sqlstate = 'P0001' then sqlerrm
            when sqlstate = '23505' then 'Conflicting SKU, slug or stock operation.'
            else 'This row violates a product, variant or stock constraint.'
          end;
          v_results := v_results || jsonb_build_object(
            'rowNumber', (v_row->>'rowNumber')::integer, 'action', 'error',
            'errors', jsonb_build_array(v_message)
          );
      end;
    end loop;

    for v_check in
      select p.id, touched.value::integer as row_number
      from jsonb_each_text(v_published) touched
      join public.products p on p.id = touched.key::uuid
      where exists (
        select 1 from public.product_variants v
        where v.product_id = p.id and v.is_active and (
          v.selling_price is null or (p.type <> 'combo' and v.stock_quantity is null)
          or (p.requires_expiry and v.expiry_date is null)
        )
      )
    loop
      v_errors := true;
      v_results := v_results || jsonb_build_object(
        'rowNumber', v_check.row_number, 'action', 'error',
        'errors', jsonb_build_array('Published products require verified price, stock and applicable expiry for every active variant.')
      );
    end loop;

    if not p_commit or v_errors then
      raise exception 'Rollback preview or invalid import' using errcode = 'P9001';
    end if;
    v_replay := jsonb_build_object('committed', true, 'stockMovementsRecorded', v_movements, 'rows', v_results);
    insert into public.admin_audit_logs (id, admin_id, action, entity_type, entity_id, new_values)
    values (p_operation_id, v_admin, 'product_import', 'products', p_operation_id::text,
      jsonb_build_object('hash', v_hash, 'result', v_replay));
    return v_replay;
  exception
    when sqlstate 'P9001' then
      return jsonb_build_object(
        'committed', false, 'stockMovementsRecorded', case when v_errors then 0 else v_movements end,
        'rows', v_results
      );
  end;
end;
$$;

revoke all on function public.import_products(jsonb, uuid, boolean) from public, anon;
grant execute on function public.import_products(jsonb, uuid, boolean) to authenticated;

