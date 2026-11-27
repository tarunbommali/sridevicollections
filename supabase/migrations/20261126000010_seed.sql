-- Phase 2: Idempotent seed for 12 approved categories and singleton store_settings
-- Note: Never invent contact numbers, WhatsApp numbers, opening hours, inventory, prices, or delivery fees.

insert into public.categories (name, slug, display_order, is_active)
values
  ('Jewellery', 'jewellery', 1, true),
  ('Hair Accessories', 'hair-accessories', 2, true),
  ('Bags & Purses', 'bags-purses', 3, true),
  ('Gift Items', 'gift-items', 4, true),
  ('Home Decor', 'home-decor', 5, true),
  ('Household Items', 'household-items', 6, true),
  ('Toys & Games', 'toys-games', 7, true),
  ('Stationery', 'stationery', 8, true),
  ('Cosmetics', 'cosmetics', 9, true),
  ('Party Supplies', 'party-supplies', 10, true),
  ('Baby Care', 'baby-care', 11, true),
  ('Personal Care', 'personal-care', 12, true)
on conflict (slug) do nothing;

insert into public.store_settings (
  id,
  store_name,
  address,
  ordering_enabled,
  home_delivery_enabled,
  pickup_enabled,
  default_language,
  default_low_stock_threshold
)
values (
  1,
  'Sridevi Collections',
  'Govindapuram, Srikakulam, Andhra Pradesh 532218',
  false,
  false,
  true,
  'en',
  3
)
on conflict (id) do nothing;
