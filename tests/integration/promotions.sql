-- Run against a disposable database with migrations applied.
begin;
insert into auth.users (id) values ('61616161-6161-4161-8161-616161616161');
insert into public.admin_profiles (id, full_name)
values ('61616161-6161-4161-8161-616161616161', 'Promotion Test Admin');
insert into public.categories (id, name, slug)
values ('62626262-6262-4262-8262-626262626262', 'Promotion Test', 'promotion-test');

set local role authenticated;
select set_config('request.jwt.claim.sub', '61616161-6161-4161-8161-616161616161', true);
do $$
declare
  v_coupon public.coupons;
  v_category uuid := '62626262-6262-4262-8262-626262626262';
begin
  v_coupon := public.save_admin_coupon(null, jsonb_build_object(
    'code', 'PROMOTEST', 'name', 'Test coupon', 'type', 'percentage', 'value', 20,
    'minimum_cart_value', 0, 'maximum_discount', 50, 'applies_to_all', false,
    'starts_at', now() - interval '1 day', 'ends_at', now() + interval '1 day',
    'is_active', true, 'is_public', true
  ), '{}'::uuid[], array[v_category]);
  if v_coupon.maximum_discount <> 50 or not exists
    (select 1 from public.coupon_targets where coupon_id = v_coupon.id and category_id = v_category) then
    raise exception 'Coupon target and cap were not saved';
  end if;
  begin
    perform public.save_admin_coupon(v_coupon.id, '{"name":"Rollback"}', '{}'::uuid[], '{}'::uuid[]);
    raise exception 'Coupon accepted no eligible items';
  exception when check_violation then null;
  end;
  if not exists (select 1 from public.coupon_targets where coupon_id = v_coupon.id)
    or exists (select 1 from public.coupons where id = v_coupon.id and name = 'Rollback') then
    raise exception 'Failed target replacement changed stored data';
  end if;
  insert into public.announcements (title, starts_at, ends_at, is_active, coupon_id) values
    ('Promotion live test', now() - interval '1 hour', now() + interval '1 hour', true, v_coupon.id),
    ('Promotion future test', now() + interval '1 hour', null, true, null),
    ('Promotion expired test', now() - interval '2 hours', now() - interval '1 hour', true, null),
    ('Promotion inactive test', now() - interval '1 hour', null, false, null);
end
$$;

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  if (select array_agg(title order by title) from public.announcements where title like 'Promotion%test')
    is distinct from array['Promotion live test'] then
    raise exception 'Public announcement visibility is incorrect';
  end if;
  if has_function_privilege('anon', 'public.save_admin_coupon(uuid,jsonb,uuid[],uuid[])', 'EXECUTE') then
    raise exception 'Anonymous callers can execute the coupon write function';
  end if;
end
$$;
rollback;
