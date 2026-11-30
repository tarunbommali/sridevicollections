create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  original_filename text not null,
  display_name text not null check (length(display_name) between 1 and 255),
  cloudinary_public_id text not null unique,
  asset_id text,
  secure_url text not null,
  width integer,
  height integer,
  file_size_bytes integer,
  format text,
  source_sha256 text check (source_sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_assets_display_extension check (
    substring(display_name from '[.][A-Za-z0-9]{1,12}$')
      is not distinct from substring(original_filename from '[.][A-Za-z0-9]{1,12}$')
  )
);

alter table public.media_assets enable row level security;
revoke all on public.media_assets from public, anon, authenticated;
grant select, insert, delete on public.media_assets to authenticated;
grant update (display_name) on public.media_assets to authenticated;
grant select (cloudinary_public_id) on public.media_assets to service_role;
create policy media_assets_admin on public.media_assets to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create trigger media_assets_updated_at before update on public.media_assets
  for each row execute function public.set_updated_at();

alter table public.image_upload_sessions
  add column original_filename text,
  add column source_sha256 text check (source_sha256 ~ '^[a-f0-9]{64}$');
alter table public.product_images add column media_asset_id uuid references public.media_assets(id);

-- Earlier uploads never recorded a local filename. Derive a stable label from their storage path.
insert into public.media_assets (
  original_filename, display_name, cloudinary_public_id, asset_id, secure_url, width, height, file_size_bytes, format, created_at
)
select distinct on (i.cloudinary_public_id)
  n.filename, n.filename, i.cloudinary_public_id, i.asset_id, i.secure_url, i.width, i.height, i.file_size_bytes, i.format, i.created_at
from public.product_images i
cross join lateral (select right(split_part(reverse(i.cloudinary_public_id), '/', 1), 240) as reversed_name) s
cross join lateral (select reverse(s.reversed_name) || '.' || coalesce(nullif(i.format, ''), 'jpg') as filename) n
order by i.cloudinary_public_id, i.created_at, i.id;

update public.product_images i
set media_asset_id = a.id
from public.media_assets a
where a.cloudinary_public_id = i.cloudinary_public_id;

update public.image_cleanup_jobs j
set status = 'completed'
where j.status = 'pending' and j.delivery_type = 'upload'
  and exists (select 1 from public.media_assets a where a.cloudinary_public_id = j.public_id);

alter table public.product_images alter column media_asset_id set not null;
create index media_assets_recent on public.media_assets(created_at desc, id);
create index media_assets_source_sha256 on public.media_assets(source_sha256) where source_sha256 is not null;
create index product_images_media_asset on public.product_images(media_asset_id, product_id);

-- Keep legacy storefront fields available while the reusable asset owns storage metadata.
create function public.sync_product_image_asset() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  asset public.media_assets;
  filename text;
  source_hash text;
begin
  if new.media_asset_id is null then
    select s.original_filename, s.source_sha256 into filename, source_hash from public.image_upload_sessions s
    where s.expected_public_id = new.cloudinary_public_id;
    filename := coalesce(filename, regexp_replace(new.cloudinary_public_id, '^.*/', '') || '.' || coalesce(new.format, 'jpg'));

    insert into public.media_assets (
      original_filename, display_name, cloudinary_public_id, asset_id, secure_url, width, height, file_size_bytes, format, source_sha256
    ) values (
      filename, filename, new.cloudinary_public_id, new.asset_id, new.secure_url,
      new.width, new.height, new.file_size_bytes, new.format, source_hash
    ) on conflict (cloudinary_public_id) do nothing;

    select * into strict asset from public.media_assets where cloudinary_public_id = new.cloudinary_public_id;
  else
    select * into strict asset from public.media_assets where id = new.media_asset_id;
  end if;

  new.media_asset_id := asset.id;
  new.cloudinary_public_id := asset.cloudinary_public_id;
  new.asset_id := asset.asset_id;
  new.secure_url := asset.secure_url;
  new.width := asset.width;
  new.height := asset.height;
  new.file_size_bytes := asset.file_size_bytes;
  new.format := asset.format;
  return new;
end;
$$;
create trigger product_image_asset before insert or update of media_asset_id, cloudinary_public_id, asset_id, secure_url
  on public.product_images for each row execute function public.sync_product_image_asset();

-- Legacy replacement and removal paths still enqueue cleanup. Retain every library asset until explicitly deleted.
create function public.retain_gallery_asset_on_cleanup() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.delivery_type = 'upload' and exists (
    select 1 from public.media_assets where cloudinary_public_id = new.public_id
  ) then
    return null;
  end if;
  return new;
end;
$$;
create trigger retain_gallery_asset_on_cleanup before insert on public.image_cleanup_jobs
  for each row execute function public.retain_gallery_asset_on_cleanup();

create function public.queue_deleted_gallery_asset() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.image_cleanup_jobs (public_id, asset_id)
  values (old.cloudinary_public_id, old.asset_id);
  return old;
end;
$$;
create trigger queue_deleted_gallery_asset after delete on public.media_assets
  for each row execute function public.queue_deleted_gallery_asset();

create function public.list_media_gallery(
  p_search text, p_status text, p_category_id uuid, p_product_id uuid, p_page integer, p_page_size integer
) returns jsonb language sql stable security invoker set search_path = '' as $$
  with filtered as (
    select a.*
    from public.media_assets a
    where (p_status <> 'linked' or exists (select 1 from public.product_images i where i.media_asset_id = a.id))
      and (p_status <> 'unassigned' or not exists (select 1 from public.product_images i where i.media_asset_id = a.id))
      and (p_search = '' or strpos(lower(a.display_name), lower(p_search)) > 0
        or strpos(lower(a.original_filename), lower(p_search)) > 0
        or exists (
          select 1 from public.product_images i join public.products p on p.id = i.product_id
          where i.media_asset_id = a.id and
            (strpos(lower(p.name), lower(p_search)) > 0 or strpos(lower(p.sku), lower(p_search)) > 0)
        ))
      and ((p_product_id is null and p_category_id is null) or exists (
        select 1 from public.product_images i join public.products p on p.id = i.product_id
        where i.media_asset_id = a.id and (p_product_id is null or p.id = p_product_id)
          and (p_category_id is null or p.category_id = p_category_id)
      ))
  ), page as (
    select * from filtered order by created_at desc, id
    limit least(greatest(p_page_size, 1), 60) offset ((greatest(p_page, 1)::bigint - 1) * least(greatest(p_page_size, 1), 60))
  )
  select jsonb_build_object('total', (select count(*) from filtered), 'counts', (
    select jsonb_build_object('all', count(*), 'linked', count(*) filter (where linked),
      'unassigned', count(*) filter (where not linked))
    from (select exists (select 1 from public.product_images i where i.media_asset_id = a.id) as linked
      from public.media_assets a) totals
  ), 'images', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'originalFilename', a.original_filename, 'displayName', a.display_name, 'url', a.secure_url,
      'links', coalesce((
        select jsonb_agg(jsonb_build_object('id', i.id, 'productId', p.id, 'name', p.name, 'sku', p.sku,
          'variantId', i.variant_id, 'primary', i.is_primary, 'order', i.display_order) order by p.name, i.id)
        from public.product_images i join public.products p on p.id = i.product_id where i.media_asset_id = a.id
      ), '[]'::jsonb)
    ) order by a.created_at desc, a.id) from page a
  ), '[]'::jsonb));
$$;

create function public.rename_media_gallery(p_names jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  item record;
  current_name text;
  changed integer := 0;
begin
  if not public.is_admin() then raise exception 'Active admin required' using errcode = '42501'; end if;
  if jsonb_typeof(p_names) <> 'array' or jsonb_array_length(p_names) not between 1 and 60 then
    raise exception 'Select between 1 and 60 images' using errcode = '22023';
  end if;
  for item in select * from jsonb_to_recordset(p_names) as n(id uuid, name text) order by id loop
    select original_filename into current_name from public.media_assets where id = item.id;
    if not found then raise exception 'Image not found' using errcode = 'P0002'; end if;
    if item.name is null or length(item.name) not between 1 and 230 or item.name <> btrim(item.name)
      or item.name ~ '[[:cntrl:]<>:"/\\|?*]' or item.name ~ '^[.]|[.]$' then
      raise exception 'Enter a valid image name' using errcode = '22023';
    end if;
    update public.media_assets
    set display_name = item.name || coalesce(substring(current_name from '[.][A-Za-z0-9]{1,12}$'), '')
    where id = item.id;
    changed := changed + 1;
  end loop;
  return changed;
end;
$$;

create function public.change_media_gallery_links(p_ids uuid[], p_action text, p_source uuid, p_target uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  selected_id uuid;
  current_link public.product_images;
  asset public.media_assets;
  next_order integer;
  existing_count integer;
  changed integer := 0;
begin
  if not public.is_admin() then raise exception 'Active admin required' using errcode = '42501'; end if;
  if coalesce(cardinality(p_ids), 0) not between 1 and 60 or p_action not in ('link', 'reassign', 'unlink', 'delete') then
    raise exception 'Invalid gallery action' using errcode = '22023';
  end if;
  if (p_action in ('reassign', 'unlink') and p_source is null)
    or (p_action in ('link', 'reassign') and p_target is null)
    or (p_action = 'reassign' and p_source = p_target) then
    raise exception 'Choose a valid source and destination' using errcode = '22023';
  end if;

  -- Use the same product lock as signed upload registration, then serialize assets by ID.
  perform 1 from public.products where id in (p_source, p_target) order by id for update;
  if p_action in ('link', 'reassign') and not exists (
    select 1 from public.products where id = p_target and status <> 'archived'
  ) then raise exception 'Choose a non-archived product' using errcode = '22023'; end if;

  perform 1 from public.media_assets where id = any(p_ids) order by id for update;
  for selected_id in select distinct unnest(p_ids) order by 1 loop
    select * into asset from public.media_assets where id = selected_id;
    if not found then raise exception 'Image not found' using errcode = 'P0002'; end if;

    if p_action = 'delete' then
      if exists (select 1 from public.product_images where media_asset_id = selected_id) then
        raise exception 'Unlink this image from all products before deleting it' using errcode = '23503';
      end if;
      delete from public.media_assets where id = selected_id;
      changed := changed + 1;
      continue;
    end if;

    if p_action in ('reassign', 'unlink') then
      select * into current_link from public.product_images
      where product_id = p_source and media_asset_id = selected_id order by display_order, id limit 1;
      if not found then
        if p_action = 'unlink' or exists (select 1 from public.product_images where product_id = p_target and media_asset_id = selected_id) then
          continue;
        end if;
        raise exception 'Image is no longer linked to the source product' using errcode = 'P0002';
      end if;
    end if;

    if p_action in ('link', 'reassign') and not exists (
      select 1 from public.product_images where product_id = p_target and media_asset_id = selected_id
    ) then
      select count(*), coalesce(max(display_order) + 1, 0)
      into existing_count, next_order from public.product_images where product_id = p_target;
      if existing_count >= 4 then raise exception 'Maximum of 4 images allowed per product' using errcode = '23514'; end if;
      insert into public.product_images (product_id, media_asset_id, cloudinary_public_id, secure_url, alt_text, display_order, is_primary)
      values (p_target, selected_id, asset.cloudinary_public_id, asset.secure_url, current_link.alt_text, next_order,
        not exists (select 1 from public.product_images where product_id = p_target and is_primary));
    end if;

    if p_action in ('reassign', 'unlink') then
      delete from public.product_images where product_id = p_source and media_asset_id = selected_id;
      update public.product_images set is_primary = true
      where id = (
        select id from public.product_images where product_id = p_source
        and not exists (select 1 from public.product_images where product_id = p_source and is_primary)
        order by display_order, id limit 1
      );
    end if;

    changed := changed + 1;
  end loop;
  return changed;
end;
$$;

revoke all on function public.list_media_gallery(text, text, uuid, uuid, integer, integer) from public, anon, service_role;
revoke all on function public.rename_media_gallery(jsonb) from public, anon, service_role;
revoke all on function public.change_media_gallery_links(uuid[], text, uuid, uuid) from public, anon, service_role;
grant execute on function public.list_media_gallery(text, text, uuid, uuid, integer, integer) to authenticated;
grant execute on function public.rename_media_gallery(jsonb) to authenticated;
grant execute on function public.change_media_gallery_links(uuid[], text, uuid, uuid) to authenticated;

create function public.register_gallery_asset(p_session_id uuid, p_asset jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  session public.image_upload_sessions;
  saved_id uuid;
  filename text;
begin
  if not public.is_admin() then raise exception 'Active admin required' using errcode = '42501'; end if;
  select * into session from public.image_upload_sessions
  where id = p_session_id and admin_id = (select auth.uid()) and purpose = 'media_asset'
  for update;
  if not found or session.expected_public_id is distinct from p_asset->>'publicId' then
    raise exception 'Upload session not found' using errcode = 'P0002';
  end if;
  select id into saved_id from public.media_assets where cloudinary_public_id = session.expected_public_id;
  if found then return saved_id; end if;
  if session.status <> 'pending' or session.expires_at < now() then
    raise exception 'Upload session has expired' using errcode = '22023';
  end if;
  filename := coalesce(session.original_filename, regexp_replace(session.expected_public_id, '^.*/', '') || '.' || (p_asset->>'format'));
  insert into public.media_assets (original_filename, display_name, cloudinary_public_id, asset_id, secure_url, width, height, file_size_bytes, format, source_sha256)
  values (filename, filename, session.expected_public_id, p_asset->>'assetId', p_asset->>'secureUrl',
    (p_asset->>'width')::integer, (p_asset->>'height')::integer, (p_asset->>'bytes')::integer, p_asset->>'format', session.source_sha256)
  returning id into saved_id;
  update public.image_upload_sessions set status = 'completed' where id = p_session_id;
  return saved_id;
end;
$$;
revoke all on function public.register_gallery_asset(uuid, jsonb) from public, anon, service_role;
grant execute on function public.register_gallery_asset(uuid, jsonb) to authenticated;

CREATE OR REPLACE FUNCTION public.register_product_image (
  p_product_id           uuid,
  p_session_id           uuid,
  p_variant_id           uuid,
  p_cloudinary_public_id text,
  p_asset_id             text,
  p_secure_url           text,
  p_alt_text             text,
  p_width                integer,
  p_height               integer,
  p_file_size_bytes      integer,
  p_format               text,
  p_replace_image_id     uuid    DEFAULT NULL::uuid
)
  RETURNS public.product_images
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_session public.image_upload_sessions;
  v_existing public.product_images;
  v_old_image public.product_images;
  v_count integer;
  v_next_order integer;
  v_has_primary boolean;
  v_inserted public.product_images;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: active admin required' using errcode = '42501';
  end if;

  -- Lock parent product row to serialize concurrent image attachments
  perform 1 from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  select * into v_session from public.image_upload_sessions
  where id = p_session_id and admin_id = (select auth.uid()) and product_id = p_product_id
    and purpose = 'product_image' and expected_public_id = p_cloudinary_public_id
  for update;
  if not found then raise exception 'Upload session not found' using errcode = 'P0002'; end if;

  -- Idempotent finalize retry: return existing image if same product + public_id
  select *
  into v_existing
  from public.product_images
  where cloudinary_public_id = p_cloudinary_public_id and product_id = p_product_id
  limit 1;

  if found then
    return v_existing;
  end if;
  if v_session.status <> 'pending' or v_session.expires_at < now() then
    raise exception 'Upload session has expired' using errcode = '22023';
  end if;

  if p_replace_image_id is not null then
    select *
    into v_old_image
    from public.product_images
    where id = p_replace_image_id
      and product_id = p_product_id
    for update;

    if not found then
      raise exception 'Image to replace not found' using errcode = 'P0002';
    end if;

    delete from public.product_images where id = v_old_image.id;

    insert into public.image_cleanup_jobs (public_id, asset_id, delivery_type, status)
    values (v_old_image.cloudinary_public_id, v_old_image.asset_id, 'upload', 'pending');

    insert into public.product_images (
      product_id, variant_id, cloudinary_public_id, asset_id, secure_url,
      alt_text, width, height, file_size_bytes, format, display_order, is_primary
    )
    values (
      p_product_id, coalesce(p_variant_id, v_old_image.variant_id),
      p_cloudinary_public_id, p_asset_id, p_secure_url,
      coalesce(p_alt_text, v_old_image.alt_text), p_width, p_height,
      p_file_size_bytes, p_format, v_old_image.display_order, v_old_image.is_primary
    )
    returning * into v_inserted;
  else
    select count(*), coalesce(max(display_order) + 1, 0), coalesce(bool_or(is_primary), false)
    into v_count, v_next_order, v_has_primary
    from public.product_images
    where product_id = p_product_id;

    if v_count >= 4 then
      raise exception 'Maximum of 4 images allowed per product' using errcode = '22000';
    end if;

    insert into public.product_images (
      product_id, variant_id, cloudinary_public_id, asset_id, secure_url,
      alt_text, width, height, file_size_bytes, format, display_order, is_primary
    )
    values (
      p_product_id, p_variant_id, p_cloudinary_public_id, p_asset_id, p_secure_url,
      p_alt_text, p_width, p_height, p_file_size_bytes, p_format,
      v_next_order, (not v_has_primary)
    )
    returning * into v_inserted;
  end if;

  update public.image_upload_sessions
  set status = 'completed'
  where id = p_session_id;

  return v_inserted;
end;
$function$;

