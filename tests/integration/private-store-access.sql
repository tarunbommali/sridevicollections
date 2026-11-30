-- Run against a disposable database with all migrations applied.
begin;
insert into auth.users (id) values
  ('71300000-0000-4000-8000-000000000001'),
  ('71300000-0000-4000-8000-000000000002'),
  ('71300000-0000-4000-8000-000000000003');
insert into public.admin_profiles (id, full_name, is_active) values
  ('71300000-0000-4000-8000-000000000002', 'Inactive Test Admin', false),
  ('71300000-0000-4000-8000-000000000003', 'Active Test Admin', true);
insert into public.categories (id, name, slug)
values ('71300000-0000-4000-8000-000000000004', 'Access Test', 'access-test');
insert into public.products (id, name, slug, sku, category_id, status)
values ('71300000-0000-4000-8000-000000000005', 'Access Test', 'access-test', 'ACCESS-TEST',
  '71300000-0000-4000-8000-000000000004', 'published');
insert into public.product_variants (id, product_id, sku, name, selling_price, purchase_cost, stock_quantity)
values ('71300000-0000-4000-8000-000000000006', '71300000-0000-4000-8000-000000000005',
  'ACCESS-TEST-1', 'Test Variant', 200, 100, 1);
update public.store_settings set payment_qr_public_id = 'test-private-qr' where id = 1;

set local role anon;
do $$
begin
  if not exists (select 1 from public.public_store_settings)
    or not exists (select 1 from public.public_product_variants where sku = 'ACCESS-TEST-1') then
    raise exception 'Anonymous storefront reads must continue working';
  end if;
  if has_column_privilege('public.product_variants', 'purchase_cost', 'SELECT')
    or has_column_privilege('public.store_settings', 'payment_qr_public_id', 'SELECT') then
    raise exception 'Anonymous role can read a private column';
  end if;
  if not exists (select gift_packing_fee, gift_packing_free from public.public_store_settings)
    or not exists (select 1 from public.products where sku = 'ACCESS-TEST' and not gift_packing_eligible)
    or has_column_privilege('public.products', 'gift_packing_eligible', 'UPDATE')
    or has_column_privilege('public.store_settings', 'gift_packing_free', 'UPDATE') then
    raise exception 'Anonymous gift packing access is incorrect';
  end if;
end
$$;

set local role authenticated;
do $$
declare
  subject text;
begin
  foreach subject in array array['71300000-0000-4000-8000-000000000001', '71300000-0000-4000-8000-000000000002']
  loop
    perform set_config('request.jwt.claim.sub', subject, true);
    if exists (select purchase_cost from public.product_variants where sku = 'ACCESS-TEST-1')
      or exists (select payment_qr_public_id from public.store_settings where id = 1) then
      raise exception 'Authenticated non-admin can read private fields';
    end if;
    update public.products set gift_packing_eligible = true where sku = 'ACCESS-TEST';
    if found then raise exception 'Non-admin can edit gift packing eligibility'; end if;
    update public.store_settings set gift_packing_free = true where id = 1;
    if found then raise exception 'Non-admin can edit gift packing settings'; end if;
  end loop;

  perform set_config('request.jwt.claim.sub', '71300000-0000-4000-8000-000000000003', true);
  if not exists (select 1 from public.product_variants where sku = 'ACCESS-TEST-1' and purchase_cost = 100)
    or not exists (select 1 from public.store_settings where id = 1 and payment_qr_public_id = 'test-private-qr') then
    raise exception 'Active admin lost private field access';
  end if;
  update public.products set gift_packing_eligible = true where sku = 'ACCESS-TEST';
  if not found then raise exception 'Active admin could not enable gift packing'; end if;
  update public.store_settings set gift_packing_fee = 30, gift_packing_free = true where id = 1;
  if not found then raise exception 'Active admin could not edit gift packing settings'; end if;
end
$$;
set local role anon;
do $$
begin
  if not exists (select 1 from public.public_store_settings where gift_packing_fee = 30 and gift_packing_free)
    or not exists (select 1 from public.products where sku = 'ACCESS-TEST' and gift_packing_eligible) then
    raise exception 'Updated gift packing settings must be visible to checkout';
  end if;
end
$$;
rollback;
