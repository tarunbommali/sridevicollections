begin;
insert into auth.users (id) values ('14141414-1414-4414-8414-141414141414');
insert into public.admin_profiles (id, full_name, is_active)
values ('14141414-1414-4414-8414-141414141414', 'Variant Test Admin', true);
insert into public.categories (id, name, slug)
values ('15151515-1515-4515-8515-151515151515', 'Variant Test', 'variant-test');
insert into public.products (id, sku, name, slug, category_id)
values ('16161616-1616-4616-8616-161616161616', 'TEST-VARIANT-PRODUCT', 'Variant Test Product',
  'variant-test-product', '15151515-1515-4515-8515-151515151515');

alter table public.product_variants disable trigger trg_check_variant_changes;
insert into public.product_variants (id, product_id, sku, name, selling_price, stock_quantity)
values
  ('17171717-1717-4717-8717-171717171717', '16161616-1616-4616-8616-161616161616', 'TEST-DEFAULT', 'Default', null, null),
  ('18181818-1818-4818-8818-181818181818', '16161616-1616-4616-8616-161616161616', 'TEST-LEGACY', ' default ', 100, 1);
alter table public.product_variants enable trigger trg_check_variant_changes;

set local role authenticated;
select set_config('request.jwt.claim.sub', '14141414-1414-4414-8414-141414141414', true);

do $$
declare
  v_product uuid := '16161616-1616-4616-8616-161616161616';
  v_default uuid := '17171717-1717-4717-8717-171717171717';
  v_legacy uuid := '18181818-1818-4818-8818-181818181818';
begin
  begin
    insert into public.product_variants (product_id, sku, name, selling_price)
    values (v_product, 'TEST-DUPLICATE', ' DEFAULT ', 100);
    raise exception 'Duplicate active name was accepted';
  exception when check_violation then null;
  end;

  perform public.update_admin_variant(v_default, '{"selling_price":99,"stock_quantity":0}');
  if not exists (select 1 from public.stock_movements where variant_id = v_default
    and previous_quantity is null and new_quantity = 0 and quantity_change = 0) then
    raise exception 'Verifying zero stock was not audited';
  end if;

  begin
    update public.products set status = 'published' where id = v_product;
    raise exception 'Legacy duplicates were published';
  exception when check_violation then null;
  end;

  perform public.update_admin_variant(v_legacy, '{"name":"Large"}');
  update public.products set status = 'published' where id = v_product;
  if not exists (select 1 from public.products where id = v_product and status = 'published') then
    raise exception 'A verified product did not publish';
  end if;

  begin
    perform public.update_admin_variant(v_legacy, '{"name":" default "}');
    raise exception 'Renaming to a duplicate was accepted';
  exception when check_violation then null;
  end;

  perform public.update_admin_variant(v_default, '{"is_active":false}');
  if not exists (select 1 from public.product_variants where id = v_default and not is_active)
    or not exists (select 1 from public.stock_movements where variant_id = v_default) then
    raise exception 'Removing a variant failed to retain it and its history';
  end if;

  begin
    perform public.update_admin_variant(v_legacy, '{"is_active":false}');
    raise exception 'The last active published variant was removed';
  exception when check_violation then null;
  end;
end;
$$;
rollback;
