-- Run on a disposable database after applying all migrations.
begin;
insert into auth.users(id) values ('41414141-4141-4141-8141-414141414141');
insert into public.admin_profiles(id, full_name) values ('41414141-4141-4141-8141-414141414141', 'Folder Test Admin');
insert into public.categories(id, name, slug) values
 ('42424242-4242-4242-8242-424242424242', 'Folder Test Bags', 'folder-test-bags'),
 ('43434343-4343-4343-8343-434343434343', 'Folder Test Gifts', 'folder-test-gifts');
insert into public.products(id, name, sku, slug, category_id) values
 ('44444444-4444-4444-8444-444444444444', 'Test Bag', 'FOLDER-BAG', 'folder-test-bag', '42424242-4242-4242-8242-424242424242'),
 ('45454545-4545-4545-8545-454545454545', 'Test Gift', 'FOLDER-GIFT', 'folder-test-gift', '43434343-4343-4343-8343-434343434343');
insert into public.image_upload_sessions(id, admin_id, expected_public_id, purpose, original_filename, expected_asset_folder, expires_at)
values ('46464646-4646-4646-8646-464646464646','41414141-4141-4141-8141-414141414141',
 'slc_img_test_folder', 'media_asset', 'Photo.png', 'sridevi-collections/development/products/unassigned', now() + interval '15 minutes');

set local role authenticated;
select set_config('request.jwt.claim.sub', '41414141-4141-4141-8141-414141414141', true);
do $$
declare
  saved_id uuid;
  plan public.media_folder_plan;
  first_product uuid := '44444444-4444-4444-8444-444444444444';
  second_product uuid := '45454545-4545-4545-8545-454545454545';
  delivery text := 'https://res.cloudinary.com/demo/image/upload/v100/slc_img_test_folder.png';
begin
  saved_id := public.register_gallery_asset('46464646-4646-4646-8646-464646464646',
    jsonb_build_object('publicId','slc_img_test_folder','assetId','immutable-test-asset','secureUrl',delivery,
      'format','png','width',10,'height',10,'bytes',40));
  select * into plan from public.media_folder_plan where id = saved_id;
  if plan.asset_folder <> 'sridevi-collections/development/products/unassigned' or
    plan.desired_folder is distinct from plan.asset_folder or plan.cloudinary_display_name is distinct from 'Photo.png' then
    raise exception 'Initial managed folder or display name was not recorded';
  end if;
  perform public.change_media_gallery_links(array[saved_id], 'link', null, first_product);
  select * into plan from public.media_folder_plan where id = saved_id;
  if plan.desired_folder <> 'sridevi-collections/development/products/folder-test-bags' then
    raise exception 'Product link did not select its category folder';
  end if;
  perform public.change_media_gallery_links(array[saved_id], 'link', null, second_product);
  select * into plan from public.media_folder_plan where id = saved_id;
  if plan.desired_folder <> 'sridevi-collections/development/products/shared' then
    raise exception 'Cross-category links did not select the shared folder';
  end if;
  perform public.change_media_gallery_links(array[saved_id], 'unlink', first_product, null);
  select * into plan from public.media_folder_plan where id = saved_id;
  if plan.desired_folder <> 'sridevi-collections/development/products/folder-test-gifts' then
    raise exception 'Unlink did not leave the remaining category';
  end if;
  perform public.change_media_gallery_links(array[saved_id], 'unlink', second_product, null);
  perform public.rename_media_gallery(jsonb_build_array(jsonb_build_object('id', saved_id, 'name', 'renamed')));
  select * into plan from public.media_folder_plan where id = saved_id;
  if plan.desired_folder <> 'sridevi-collections/development/products/unassigned'
    or plan.display_name <> 'renamed.png' or plan.cloudinary_display_name <> 'Photo.png'
    or plan.cloudinary_public_id <> 'slc_img_test_folder' or plan.secure_url <> delivery then
    raise exception 'Rename or unlink changed storage identity or lost desired state';
  end if;
end;
$$;
set local role service_role;
do $$
begin
  if not exists (select 1 from public.pending_media_folder_sync where cloudinary_public_id = 'slc_img_test_folder') then
    raise exception 'Service role could not see a pending managed rename';
  end if;
  update public.media_assets
  set folder_sync_attempted_at = now(), cloudinary_display_name = 'renamed.png', folder_sync_error = null
  where cloudinary_public_id = 'slc_img_test_folder';
  if exists (select 1 from public.pending_media_folder_sync where cloudinary_public_id = 'slc_img_test_folder') then
    raise exception 'Confirmed metadata remained pending';
  end if;
  if exists (select 1 from public.pending_media_folder_sync where asset_folder is null) then
    raise exception 'The worker must never select legacy assets';
  end if;
end;
$$;
rollback;
