-- Run after applying all migrations to a disposable database.
begin;

insert into auth.users (id) values
  ('30303030-3030-4030-8030-303030303030'),
  ('31313131-3131-4131-8131-313131313131');
insert into public.admin_profiles (id, full_name)
values ('30303030-3030-4030-8030-303030303030', 'Gallery Test Admin');
insert into public.products (id, name, slug, sku) values
  ('32323232-3232-4232-8232-323232323232', 'Gallery Test Source', 'gallery-test-source', 'GALLERY-SOURCE'),
  ('33333333-3333-4333-8333-333333333333', 'Gallery Test Target', 'gallery-test-target', 'GALLERY-TARGET');
insert into public.image_upload_sessions (admin_id, product_id, expected_public_id, original_filename, expires_at)
values ('30303030-3030-4030-8030-303030303030', '32323232-3232-4232-8232-323232323232',
  'test/gallery-sample', 'IMG_001.JPG', now() + interval '15 minutes');
insert into public.image_upload_sessions (admin_id, expected_public_id, original_filename, source_sha256, expires_at, purpose)
values ('30303030-3030-4030-8030-303030303030', 'test/gallery-unassigned', 'misc.png', repeat('a', 64), now() + interval '15 minutes', 'media_asset');

set local role authenticated;
select set_config('request.jwt.claim.sub', '30303030-3030-4030-8030-303030303030', true);

do $$
declare
  source_id uuid := '32323232-3232-4232-8232-323232323232';
  target_id uuid := '33333333-3333-4333-8333-333333333333';
  linked public.product_images;
  standalone_id uuid;
  import_session uuid;
  rejected boolean := false;
  gallery jsonb;
  extras uuid[];
begin
  select id into import_session from public.image_upload_sessions where expected_public_id = 'test/gallery-sample';
  linked := public.register_product_image(source_id, import_session, null, 'test/gallery-sample', 'asset-1',
    'https://res.cloudinary.com/demo/image/upload/gallery-sample.jpg', null, 10, 10, 100, 'jpg');

  if linked.media_asset_id is null then raise exception 'Registration did not provision the asset'; end if;
  perform public.change_media_gallery_links(array[linked.media_asset_id], 'link', null, target_id);
  if (select count(*) from public.product_images where media_asset_id = linked.media_asset_id) <> 2 then
    raise exception 'One asset must support two product associations';
  end if;
  if public.register_product_image(source_id, import_session, null, 'test/gallery-sample', 'asset-1',
    linked.secure_url, null, 10, 10, 100, 'jpg') is distinct from linked then raise exception 'Linked upload retry changed the image'; end if;

  select id into import_session from public.image_upload_sessions where expected_public_id = 'test/gallery-unassigned';
  standalone_id := public.register_gallery_asset(import_session,
    '{"publicId":"test/gallery-unassigned","assetId":"asset-2","secureUrl":"https://res.cloudinary.com/demo/image/upload/gallery-unassigned.png","format":"png","width":20,"height":20,"bytes":150}');
  if not exists (select 1 from public.media_assets where id = standalone_id and source_sha256 = repeat('a', 64)) then
    raise exception 'Unassigned registration did not preserve the original file checksum';
  end if;
  perform public.rename_media_gallery(jsonb_build_array(
    jsonb_build_object('id', linked.media_asset_id, 'name', 'gallery-rename-01'),
    jsonb_build_object('id', standalone_id, 'name', 'gallery-rename-02')
  ));
  if (select display_name from public.media_assets where id = linked.media_asset_id) <> 'gallery-rename-01.JPG'
    or (select display_name from public.media_assets where id = standalone_id) <> 'gallery-rename-02.png'
    or (select secure_url from public.media_assets where id = linked.media_asset_id) <> linked.secure_url
    or (select original_filename from public.media_assets where id = linked.media_asset_id) <> 'IMG_001.JPG' then
    raise exception 'Rename changed immutable metadata or lost the original extension';
  end if;
  gallery := public.list_media_gallery('gallery-rename', 'all', null, null, 1, 24);
  if (gallery->>'total')::integer <> 2 then raise exception 'Renamed assets are not searchable'; end if;

  with inserted as (
    insert into public.media_assets (original_filename, display_name, cloudinary_public_id, secure_url)
    select 'extra-' || n || '.jpg', 'extra-' || n || '.jpg', 'test/gallery-extra-' || n,
      'https://res.cloudinary.com/demo/image/upload/extra-' || n || '.jpg'
    from generate_series(1, 4) n returning id
  ) select array_agg(id) into extras from inserted;
  begin
    perform public.change_media_gallery_links(extras, 'link', null, target_id);
    raise exception 'A product accepted more than four images';
  exception when check_violation then null;
  end;
  if exists (select 1 from public.product_images where media_asset_id = any(extras)) then
    raise exception 'Rejected bulk linking wrote a partial batch';
  end if;

  begin
    perform public.change_media_gallery_links(array[linked.media_asset_id], 'delete', null, null);
  exception when foreign_key_violation then rejected := true;
  end;
  if not rejected then raise exception 'A linked asset was eligible for deletion'; end if;

  perform public.change_media_gallery_links(array[linked.media_asset_id], 'unlink', source_id, null);
  perform public.change_media_gallery_links(array[linked.media_asset_id], 'reassign', target_id, source_id);
  if not exists (select 1 from public.product_images where media_asset_id = linked.media_asset_id and product_id = source_id and is_primary)
    or exists (select 1 from public.product_images where media_asset_id = linked.media_asset_id and product_id = target_id) then
    raise exception 'Reassignment did not move the association and maintain a primary photo';
  end if;
  perform public.change_media_gallery_links(array[linked.media_asset_id], 'unlink', source_id, null);
  if not exists (select 1 from public.media_assets where id = linked.media_asset_id)
    or exists (select 1 from public.image_cleanup_jobs where public_id = 'test/gallery-sample') then
    raise exception 'Unlink must retain the asset without scheduling a deletion';
  end if;
  perform public.change_media_gallery_links(array[linked.media_asset_id], 'delete', null, null);
  if not exists (select 1 from public.image_cleanup_jobs where public_id = 'test/gallery-sample' and status = 'pending') then
    raise exception 'Permanent deletion did not queue cleanup';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', '31313131-3131-4131-8131-313131313131', true);
do $$
begin
  if exists (select 1 from public.media_assets) then raise exception 'Non-admin can read gallery assets'; end if;
  begin
    perform public.rename_media_gallery('[]');
    raise exception 'Non-admin can call rename';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
