-- Phase 2: Enums, trigger helper, and admin_profiles

create extension if not exists pgcrypto with schema extensions;

create type public.product_status as enum (
  'draft',
  'published',
  'unpublished',
  'archived'
);

create type public.product_type as enum (
  'standard',
  'combo'
);

create type public.selling_unit as enum (
  'piece',
  'pair',
  'pack',
  'dozen',
  'set',
  'combo'
);

create type public.stock_reason as enum (
  'initial_stock',
  'new_stock',
  'sold',
  'damaged',
  'lost',
  'expired',
  'correction'
);

create type public.discount_type as enum (
  'percentage',
  'fixed_amount',
  'fixed_price'
);

create type public.discount_scope as enum (
  'product',
  'category',
  'store'
);

create type public.comparison_type as enum (
  'identical',
  'similar'
);

create type public.upload_session_status as enum (
  'pending',
  'completed',
  'expired',
  'cancelled'
);

create type public.cleanup_job_status as enum (
  'pending',
  'processing',
  'completed',
  'failed'
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.admin_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_admin_profiles_updated_at
before update on public.admin_profiles
for each row execute function public.set_updated_at();
