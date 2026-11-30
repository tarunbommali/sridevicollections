alter table public.image_upload_sessions add column expected_asset_folder text;

alter table public.media_assets
  add column asset_folder text,
  add column asset_type text not null default 'product' check (asset_type = 'product'),
  add column cloudinary_display_name text,
  add column folder_sync_attempted_at timestamptz,
  add column folder_sync_error text;

-- A verified signed upload opts new assets into managed folders. Legacy assets remain review-only.
create function public.initialize_media_asset_folder() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  select s.expected_asset_folder, s.original_filename
  into new.asset_folder, new.cloudinary_display_name
  from public.image_upload_sessions s
  where s.expected_public_id = new.cloudinary_public_id and s.purpose in ('product_image', 'media_asset');
  return new;
end;
$$;

create trigger initialize_media_asset_folder before insert on public.media_assets
  for each row execute function public.initialize_media_asset_folder();

create index media_assets_folder_sync_attempt on public.media_assets(folder_sync_attempted_at nulls first, id)
  where asset_folder is not null;

create view public.media_folder_plan with (security_invoker = true) as
select a.id, a.asset_id, a.cloudinary_public_id, a.secure_url, a.display_name, a.asset_folder,
  a.cloudinary_display_name, a.folder_sync_attempted_at, a.folder_sync_error,
  categories.category_key,
  case when a.asset_folder is not null then
    regexp_replace(a.asset_folder, '/products/[^/]+$', '') || '/products/' || categories.category_key
  end as desired_folder
from public.media_assets a
cross join lateral (
  select case
    when count(distinct category_key) > 1 then 'shared'
    else coalesce(min(category_key), 'unassigned')
  end as category_key
  from (
    select case when c.slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' then c.slug else 'unassigned' end as category_key
    from public.product_images i
    join public.products p on p.id = i.product_id
    left join public.categories c on c.id = p.category_id
    where i.media_asset_id = a.id
  ) links
) categories;

revoke all on public.media_folder_plan from public, anon, authenticated;
grant select on public.media_folder_plan to authenticated, service_role;
grant select (id, asset_id, secure_url, display_name, asset_folder, cloudinary_display_name, folder_sync_attempted_at, folder_sync_error)
  on public.media_assets to service_role;
grant update (asset_folder, cloudinary_display_name, folder_sync_attempted_at, folder_sync_error)
  on public.media_assets to service_role;
grant select (id, product_id, media_asset_id) on public.product_images to service_role;
grant select (id, category_id) on public.products to service_role;
grant select (id, slug) on public.categories to service_role;

create view public.pending_media_folder_sync with (security_invoker = true) as
select * from public.media_folder_plan
where asset_folder is not null and asset_id is not null
  and (asset_folder is distinct from desired_folder or cloudinary_display_name is distinct from display_name);

revoke all on public.pending_media_folder_sync from public, anon, authenticated;
grant select on public.pending_media_folder_sync to service_role;
