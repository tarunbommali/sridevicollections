alter table public.products
  add column gift_packing_eligible boolean not null default false;

alter table public.store_settings
  add column gift_packing_fee integer not null default 25
    constraint store_settings_gift_packing_fee_positive check (gift_packing_fee > 0),
  add column gift_packing_free boolean not null default false;

grant select (gift_packing_fee, gift_packing_free) on public.store_settings to anon;

create or replace view public.public_store_settings with (security_invoker = true) as
select store_name, address, contact_number, whatsapp_number, opening_hours,
       ordering_enabled, home_delivery_enabled, pickup_enabled, default_language,
       gift_packing_fee, gift_packing_free
from public.store_settings
where id = 1;
