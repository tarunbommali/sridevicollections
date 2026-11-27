-- Run against a disposable database with all migrations applied.
begin;

insert into auth.users (id) values
  ('51515151-5151-4151-8151-515151515151'),
  ('52525252-5252-4252-8252-525252525252');
insert into public.admin_profiles (id, full_name)
values ('51515151-5151-4151-8151-515151515151', 'Stock Test Admin');
insert into public.categories (name, slug) values ('Stock Test Category', 'stock-test-category');
insert into public.products (sku, name, slug, category_id)
select 'STOCK-TEST', 'Stock Test', 'stock-test', id from public.categories where slug = 'stock-test-category';
insert into public.product_variants (id, sku, name, product_id, selling_price, stock_quantity)
select '53535353-5353-4353-8353-535353535353', 'STOCK-TEST-V', 'Default', id, 100, null
from public.products where sku = 'STOCK-TEST';

set local role authenticated;
select set_config('request.jwt.claim.sub', '52525252-5252-4252-8252-525252525252', true);
do $$
begin
  perform public.set_counted_stock(gen_random_uuid(), '53535353-5353-4353-8353-535353535353', null, 0);
  raise exception 'Non-admin counted stock unexpectedly succeeded';
exception when insufficient_privilege then null;
end;
$$;

select set_config('request.jwt.claim.sub', '51515151-5151-4151-8151-515151515151', true);
do $$
declare
  v_variant uuid := '53535353-5353-4353-8353-535353535353';
  v_open_operation uuid := gen_random_uuid();
  v_count_operation uuid := gen_random_uuid();
  v_movement public.stock_movements;
begin
  v_movement := public.set_counted_stock(v_open_operation, v_variant, null, 0, 'Counted shelf');
  if v_movement.previous_quantity is not null or v_movement.new_quantity <> 0
    or v_movement.quantity_change <> 0 or v_movement.reason <> 'initial_stock'
    or v_movement.performed_by is distinct from auth.uid() then
    raise exception 'Opening stock did not preserve the unknown-to-zero movement';
  end if;
  perform public.adjust_stock(gen_random_uuid(), v_variant, 'new_stock', 5);
  if public.set_counted_stock(v_open_operation, v_variant, null, 0, 'Counted shelf') is distinct from v_movement then
    raise exception 'Retry must return the original opening movement even after later changes';
  end if;
  begin
    perform public.set_counted_stock(gen_random_uuid(), v_variant, null, 9);
    raise exception 'An already counted variant cannot be opened again';
  exception when serialization_failure then null;
  end;
  begin
    perform public.set_counted_stock(gen_random_uuid(), v_variant, 0, 2);
    raise exception 'A stale correction overwrote a later stock adjustment';
  exception when serialization_failure then null;
  end;
  v_movement := public.set_counted_stock(v_count_operation, v_variant, 5, 2);
  if v_movement.previous_quantity <> 5 or v_movement.new_quantity <> 2
    or v_movement.quantity_change <> -3 or v_movement.reason <> 'correction' then
    raise exception 'Expected a correction movement from five to two';
  end if;
  begin
    perform public.set_counted_stock(v_count_operation, v_variant, 5, 3);
    raise exception 'An operation ID accepted a different payload';
  exception when unique_violation then null;
  end;
  begin
    perform public.adjust_stock(gen_random_uuid(), v_variant, 'lost', -3);
    raise exception 'The adjustment would create negative stock';
  exception when data_exception then null;
  end;
  if (select stock_quantity from public.product_variants where id = v_variant) <> 2
    or (select count(*) from public.stock_movements where variant_id = v_variant) <> 3 then
    raise exception 'Stock and the immutable movement ledger disagree';
  end if;
end;
$$;

rollback;
