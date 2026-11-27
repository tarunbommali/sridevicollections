-- Phase 2: Promotions & price comparisons (discount_campaigns, discount_targets, coupons, coupon_targets, product_price_comparisons)

create table public.discount_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  scope public.discount_scope not null,
  type public.discount_type not null,
  value integer not null check (value > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_active boolean not null default true,
  created_by uuid references public.admin_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_discount_campaigns_window check (ends_at > starts_at),
  constraint chk_discount_campaigns_percentage check (type <> 'percentage' or value <= 100)
);

create trigger trg_discount_campaigns_updated_at
before update on public.discount_campaigns
for each row execute function public.set_updated_at();

create table public.discount_targets (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references public.discount_campaigns (id) on delete cascade,
  product_id uuid references public.products (id) on delete cascade,
  category_id uuid references public.categories (id) on delete cascade,
  constraint chk_discount_targets_xor check (((product_id is not null)::integer + (category_id is not null)::integer) = 1)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  type public.discount_type not null,
  value integer not null check (value > 0),
  minimum_cart_value integer not null default 0 check (minimum_cart_value >= 0),
  applies_to_all boolean not null default true,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_active boolean not null default true,
  is_public boolean not null default false,
  created_by uuid references public.admin_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_coupons_code_uppercase check (code = upper(code) and length(trim(code)) > 0),
  constraint chk_coupons_window check (ends_at > starts_at),
  constraint chk_coupons_percentage check (type <> 'percentage' or value <= 100)
);

create trigger trg_coupons_updated_at
before update on public.coupons
for each row execute function public.set_updated_at();

create table public.coupon_targets (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  product_id uuid references public.products (id) on delete cascade,
  category_id uuid references public.categories (id) on delete cascade,
  constraint chk_coupon_targets_xor check (((product_id is not null)::integer + (category_id is not null)::integer) = 1)
);

create table public.product_price_comparisons (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  platform_name text not null,
  competitor_product_name text not null,
  competitor_price integer not null check (competitor_price >= 0),
  delivery_charge integer check (delivery_charge is null or delivery_charge >= 0),
  comparison_type public.comparison_type not null,
  product_url text,
  last_verified_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_product_price_comparisons_updated_at
before update on public.product_price_comparisons
for each row execute function public.set_updated_at();
