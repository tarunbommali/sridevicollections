-- Optional approved starter categories. Safe to rerun.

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
