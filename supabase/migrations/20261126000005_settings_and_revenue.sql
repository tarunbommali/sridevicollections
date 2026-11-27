-- Phase 2: Settings, delivery zones, and revenue_entries

create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  minimum_order_amount integer not null default 0 check (minimum_order_amount >= 0),
  delivery_charge integer not null default 0 check (delivery_charge >= 0),
  free_delivery_threshold integer check (free_delivery_threshold is null or free_delivery_threshold >= 0),
  is_active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_delivery_zones_updated_at
before update on public.delivery_zones
for each row execute function public.set_updated_at();

create table public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null,
  address text not null,
  contact_number text,
  whatsapp_number text,
  opening_hours text,
  ordering_enabled boolean not null default false,
  home_delivery_enabled boolean not null default false,
  pickup_enabled boolean not null default true,
  default_language text not null default 'en' check (default_language in ('en', 'te')),
  default_low_stock_threshold integer not null default 3 check (default_low_stock_threshold >= 0),
  payment_qr_public_id text,
  payment_qr_asset_id text,
  updated_at timestamptz not null default now()
);

create trigger trg_store_settings_updated_at
before update on public.store_settings
for each row execute function public.set_updated_at();

create table public.revenue_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  amount bigint not null check (amount >= 0),
  category_id uuid references public.categories (id) on delete set null,
  description text,
  recorded_by uuid references public.admin_profiles (id) on delete set null,
  voided_at timestamptz,
  voided_by uuid references public.admin_profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
