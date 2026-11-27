-- Run after migrations on a disposable database.
begin;

insert into public.store_settings (id, store_name, address)
values (1, 'Share test store', 'Share test address')
on conflict (id) do nothing;

insert into public.coupons (id, code, name, type, value, starts_at, ends_at, is_public)
values
  ('eb530d35-aafa-456e-8dee-728158a03dfa', 'TEST-SHARE-OFFER', 'Share test', 'percentage', 15, now() - interval '1 hour', now() + interval '1 hour', true),
  ('db0a434c-93bd-4fdb-a469-ba32bcd185da', 'TEST-OTHER-OFFER', 'Other test', 'fixed_amount', 50, now() - interval '1 hour', now() + interval '1 hour', true);

update public.store_settings
set website_share_coupon_id = 'eb530d35-aafa-456e-8dee-728158a03dfa',
    website_share_message_en = 'Public campaign copy'
where id = 1;

set local role anon;
do $$
begin
  if (select count(*) from public.public_website_share_offer) <> 1 or not exists (
    select 1 from public.public_website_share_offer
    where code = 'TEST-SHARE-OFFER' and value = 15 and message_en = 'Public campaign copy'
  ) then raise exception 'The view must expose only the selected live promotion'; end if;
  if has_column_privilege('public.store_settings', 'website_share_message_en', 'SELECT') or
    has_column_privilege('public.store_settings', 'website_share_coupon_id', 'UPDATE') then
    raise exception 'Anonymous users must not have direct access to the sharing settings';
  end if;
end $$;
reset role;

do $$
declare
  condition text;
begin
  foreach condition in array array[
    'is_public = false',
    'is_active = false',
    'starts_at = now() + interval ''1 minute''',
    'ends_at = now()',
    'applies_to_all = false'
  ] loop
    update public.coupons set is_public = true, is_active = true, applies_to_all = true,
      starts_at = now() - interval '1 hour', ends_at = now() + interval '1 hour'
    where code = 'TEST-SHARE-OFFER';
    execute format('update public.coupons set %s where code = %L', condition, 'TEST-SHARE-OFFER');
    if exists (select 1 from public.public_website_share_offer) then
      raise exception 'Unexpected public offer for condition %', condition;
    end if;
  end loop;
end $$;

delete from public.coupons where code = 'TEST-SHARE-OFFER';
do $$
begin
  if exists (select 1 from public.public_website_share_offer) or
    exists (select 1 from public.store_settings where website_share_coupon_id is not null) then
    raise exception 'Deleting the selected coupon must clear the promotion';
  end if;
end $$;

rollback;
