-- Phase 2: Catalogue tables (categories, products, product_variants, product_images)

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  image_url text,
  image_public_id text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_categories_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  slug text not null unique,
  category_id uuid not null references public.categories (id) on delete restrict,
  description text,
  brand text,
  type public.product_type not null default 'standard',
  status public.product_status not null default 'draft',
  is_featured boolean not null default false,
  is_best_deal boolean not null default false,
  is_clearance boolean not null default false,
  requires_expiry boolean not null default false,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references public.admin_profiles (id) on delete set null,
  updated_by uuid references public.admin_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  name text not null,
  attributes jsonb not null default '{}'::jsonb,
  selling_price integer not null check (selling_price >= 0),
  purchase_cost integer check (purchase_cost is null or purchase_cost >= 0),
  original_price integer check (original_price is null or original_price >= 0),
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  selling_unit public.selling_unit not null default 'piece',
  units_per_pack integer not null default 1 check (units_per_pack > 0),
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  expiry_date date,
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_product_variants_updated_at
before update on public.product_variants
for each row execute function public.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  cloudinary_public_id text not null,
  asset_id text,
  secure_url text not null,
  alt_text text,
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  file_size_bytes integer check (file_size_bytes is null or file_size_bytes > 0),
  format text,
  display_order integer not null default 0 check (display_order >= 0),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_product_images_updated_at
before update on public.product_images
for each row execute function public.set_updated_at();
