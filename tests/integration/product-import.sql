-- Run against a disposable database with all migrations applied.
begin;

insert into auth.users (id) values
  ('17171717-1717-4717-8717-171717171717'),
  ('18181818-1818-4818-8818-181818181818');
insert into public.admin_profiles (id, full_name, is_active)
values ('17171717-1717-4717-8717-171717171717', 'Import Test Admin', true);
insert into public.categories (name, slug) values ('Import Test Category', 'import-test-category');

set local role authenticated;
select set_config('request.jwt.claim.sub', '18181818-1818-4818-8818-181818181818', true);

do $$
begin
  perform public.import_products('[{}]', gen_random_uuid(), false);
  raise exception 'Non-admin import RPC unexpectedly succeeded';
exception when insufficient_privilege then
  null;
end;
$$;

select set_config('request.jwt.claim.sub', '17171717-1717-4717-8717-171717171717', true);

do $$
declare
  v_rows jsonb := '[
    {"rowNumber":2,"sku":"IMPORT-TEST","variant_sku":"IMPORT-TEST-A","name":"Test Product","slug":"import-test-product","category":"import test category","brand":"Sample","stock_quantity":0,"status":"published","image_filename":"sample.jpg"},
    {"rowNumber":3,"sku":"IMPORT-TEST","variant_sku":"IMPORT-TEST-B","variant_name":"Pack","original_price":150,"selling_price":125,"units_per_pack":2}
  ]';
  v_operation uuid := gen_random_uuid();
  v_result jsonb;
  v_product uuid;
begin
  v_result := public.import_products(v_rows, v_operation, false);
  if v_result->'rows'->0->>'action' <> 'create_draft'
    or exists (select 1 from public.products where sku = 'IMPORT-TEST') then
    raise exception 'Preview must show changes and roll back all writes';
  end if;

  v_result := public.import_products(v_rows || '[
    {"rowNumber":4,"sku":"IMPORT-INVALID","variant_sku":"IMPORT-INVALID","name":"Invalid product","slug":"import-invalid","category":"Missing"}
  ]'::jsonb, v_operation, true);
  if (v_result->>'committed')::boolean
    or exists (select 1 from public.products where sku = 'IMPORT-TEST')
    or exists (select 1 from public.stock_movements where operation_id = v_operation) then
    raise exception 'An invalid row must roll back the entire import and stock history';
  end if;

  v_result := public.import_products(v_rows, v_operation, true);
  select id into strict v_product from public.products where sku = 'IMPORT-TEST' and status = 'draft';
  if not (v_result->>'committed')::boolean
    or (select count(*) from public.product_variants where product_id = v_product) <> 2
    or not exists (select 1 from public.product_variants where sku = 'IMPORT-TEST-A'
      and selling_price is null and stock_quantity = 0 and import_image_filename = 'sample.jpg')
    or not exists (select 1 from public.product_variants where sku = 'IMPORT-TEST-B'
      and stock_quantity is null and original_price = 150 and selling_price = 125 and units_per_pack = 2)
    or not exists (select 1 from public.stock_movements where operation_id = v_operation
      and previous_quantity is null and quantity_change = 0 and new_quantity = 0 and reason = 'initial_stock') then
    raise exception 'Draft, variants, null prices/stock and stock history were not saved correctly';
  end if;

  if public.import_products(v_rows, v_operation, true) is distinct from v_result then
    raise exception 'Operation replay did not return the original result';
  end if;
  begin
    perform public.import_products(v_rows - 1, v_operation, true);
    raise exception 'Operation ID accepted a different file';
  exception when unique_violation then
    null;
  end;
  v_result := public.import_products(v_rows, gen_random_uuid(), true);
  if (v_result->>'stockMovementsRecorded')::int <> 0
    or v_result->'rows'->0->>'action' <> 'skipped' then
    raise exception 'Reimporting an unchanged file produced more writes';
  end if;

  v_result := public.import_products('[
    {"rowNumber":2,"sku":"IMPORT-TEST","variant_sku":"IMPORT-TEST-A","stock_quantity":8}
  ]', gen_random_uuid(), true);
  if not (v_result->>'committed')::boolean
    or not exists (select 1 from public.products where id = v_product and brand = 'Sample')
    or not exists (select 1 from public.product_variants where sku = 'IMPORT-TEST-A'
      and selling_price is null and import_image_filename = 'sample.jpg')
    or not exists (select 1 from public.stock_movements where previous_quantity = 0 and new_quantity = 8
      and quantity_change = 8 and reason = 'correction'
      and variant_id = (select id from public.product_variants where sku = 'IMPORT-TEST-A')) then
    raise exception 'Partial update did not preserve blanks or audit its stock correction';
  end if;

  v_result := public.import_products('[
    {"rowNumber":2,"sku":"IMPORT-OTHER","variant_sku":"IMPORT-TEST-A","name":"Other product","slug":"import-other","category":"Import Test Category"}
  ]', gen_random_uuid(), true);
  if (v_result->>'committed')::boolean
    or exists (select 1 from public.products where sku = 'IMPORT-OTHER') then
    raise exception 'A variant SKU was reassigned to another product';
  end if;
end;
$$;

rollback;
