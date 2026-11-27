-- Phase 2: Inventory tables (stock_movements, combo_components)

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete restrict,
  operation_id uuid not null,
  previous_quantity integer check (previous_quantity is null or previous_quantity >= 0),
  quantity_change integer not null,
  new_quantity integer not null check (new_quantity >= 0),
  reason public.stock_reason not null,
  unit_sale_price integer check (unit_sale_price is null or unit_sale_price >= 0),
  sale_amount bigint check (sale_amount is null or sale_amount >= 0),
  unit_purchase_cost integer check (unit_purchase_cost is null or unit_purchase_cost >= 0),
  category_id_snapshot uuid references public.categories (id) on delete set null,
  combo_variant_id uuid references public.product_variants (id) on delete set null,
  notes text,
  performed_by uuid references public.admin_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint uq_stock_movements_operation_variant unique (operation_id, variant_id)
);

create table public.combo_components (
  id uuid primary key default gen_random_uuid(),
  combo_variant_id uuid not null references public.product_variants (id) on delete cascade,
  component_variant_id uuid not null references public.product_variants (id) on delete restrict,
  quantity_required integer not null check (quantity_required > 0),
  created_at timestamptz not null default now(),
  constraint uq_combo_components_pair unique (combo_variant_id, component_variant_id),
  constraint chk_combo_components_not_self check (combo_variant_id <> component_variant_id)
);
