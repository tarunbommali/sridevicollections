alter table public.store_settings
  add column website_share_coupon_id uuid references public.coupons(id) on delete set null,
  add column website_share_message_en text check (char_length(website_share_message_en) <= 240),
  add column website_share_message_te text check (char_length(website_share_message_te) <= 240);

-- The settings row is a singleton. Project only the selected promotion, without
-- granting anonymous reads on the underlying settings columns.
create view public.public_website_share_offer
with (security_barrier = true)
as
select c.code, c.type, c.value, c.minimum_cart_value, c.maximum_discount,
       c.applies_to_all, c.ends_at,
       s.website_share_message_en as message_en, s.website_share_message_te as message_te
from public.store_settings s
join public.coupons c on c.id = s.website_share_coupon_id
where s.id = 1
  and c.is_public and c.is_active and c.starts_at <= now() and c.ends_at > now()
  and (c.applies_to_all or exists (
    select 1 from public.coupon_targets t where t.coupon_id = c.id
  ));

revoke all on public.public_website_share_offer from public, anon, authenticated;
grant select on public.public_website_share_offer to anon;
