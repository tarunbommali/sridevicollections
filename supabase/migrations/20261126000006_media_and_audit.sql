-- Phase 2: Media upload sessions, image cleanup jobs, and admin audit logs

create table public.image_upload_sessions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products (id) on delete cascade,
  admin_id uuid not null references public.admin_profiles (id) on delete restrict,
  expected_public_id text not null unique,
  purpose text not null default 'product_image',
  status public.upload_session_status not null default 'pending',
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.image_cleanup_jobs (
  id uuid primary key default gen_random_uuid(),
  public_id text not null,
  asset_id text,
  delivery_type text not null default 'upload',
  status public.cleanup_job_status not null default 'pending',
  attempts integer not null default 0 check (attempts >= 0),
  next_retry_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_image_cleanup_jobs_updated_at
before update on public.image_cleanup_jobs
for each row execute function public.set_updated_at();

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.admin_profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);
