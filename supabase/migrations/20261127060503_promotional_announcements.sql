alter table public.coupons add column maximum_discount integer check (maximum_discount > 0);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 120),
  description text check (length(description) <= 240),
  title_te text check (length(title_te) <= 120),
  description_te text check (length(description_te) <= 240),
  starts_at timestamptz not null,
  ends_at timestamptz,
  show_countdown boolean not null default false,
  coupon_id uuid references public.coupons(id) on delete set null,
  cta_label text check (length(cta_label) <= 40),
  cta_label_te text check (length(cta_label_te) <= 40),
  cta_href text check (length(cta_href) <= 250 and cta_href ~ '^/([a-zA-Z0-9_?#.-]|$)' and cta_href !~ '[[:space:]\\]'),
  is_dismissible boolean not null default true,
  is_active boolean not null default false,
  check (ends_at is null or ends_at > starts_at),
  check (not show_countdown or ends_at is not null),
  check ((cta_label is null) = (cta_href is null))
);

create index announcements_schedule_idx on public.announcements (starts_at desc, id) where is_active;
create index announcements_coupon_idx on public.announcements (coupon_id) where coupon_id is not null;
alter table public.announcements enable row level security;
revoke all on public.announcements from anon, authenticated;
grant select on public.announcements to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;
create policy announcements_public on public.announcements for select to anon, authenticated
  using (is_active and starts_at <= now() and (ends_at is null or ends_at > now()));
create policy announcements_admin on public.announcements for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Update a coupon and replace its targets in the same transaction.
create function public.save_admin_coupon(
  p_id uuid, p_patch jsonb, p_products uuid[] default null, p_categories uuid[] default null
) returns public.coupons language plpgsql security invoker set search_path = '' as $$
declare
  previous public.coupons;
  v_coupon public.coupons;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_id is not null then
    select * into previous from public.coupons where id = p_id for update;
    if not found then raise exception 'Coupon not found' using errcode = 'P0002'; end if;
  end if;
  v_coupon := pg_catalog.jsonb_populate_record(previous, p_patch);
  if p_id is null then
    insert into public.coupons (code, name, description, type, value, minimum_cart_value,
      maximum_discount, applies_to_all, starts_at, ends_at, is_active, is_public, created_by)
    values (v_coupon.code, v_coupon.name, v_coupon.description, v_coupon.type, v_coupon.value, v_coupon.minimum_cart_value,
      v_coupon.maximum_discount, v_coupon.applies_to_all, v_coupon.starts_at, v_coupon.ends_at, v_coupon.is_active,
      v_coupon.is_public, auth.uid()) returning * into v_coupon;
  else
    update public.coupons set code = v_coupon.code, name = v_coupon.name, description = v_coupon.description,
      type = v_coupon.type, value = v_coupon.value, minimum_cart_value = v_coupon.minimum_cart_value,
      maximum_discount = v_coupon.maximum_discount, applies_to_all = v_coupon.applies_to_all,
      starts_at = v_coupon.starts_at, ends_at = v_coupon.ends_at, is_active = v_coupon.is_active, is_public = v_coupon.is_public
    where id = p_id returning * into v_coupon;
  end if;
  if p_products is not null or p_categories is not null or v_coupon.applies_to_all then
    delete from public.coupon_targets where coupon_id = v_coupon.id;
    if not v_coupon.applies_to_all then
      insert into public.coupon_targets (coupon_id, product_id)
        select distinct v_coupon.id, target from pg_catalog.unnest(p_products) as target;
      insert into public.coupon_targets (coupon_id, category_id)
        select distinct v_coupon.id, target from pg_catalog.unnest(p_categories) as target;
    end if;
  end if;
  if not v_coupon.applies_to_all and not exists (select 1 from public.coupon_targets where coupon_id = v_coupon.id) then
    raise exception 'Select at least one eligible product or category' using errcode = '23514';
  end if;
  return v_coupon;
end;
$$;
revoke all on function public.save_admin_coupon(uuid,jsonb,uuid[],uuid[]) from public, anon;
grant execute on function public.save_admin_coupon(uuid,jsonb,uuid[],uuid[]) to authenticated;
