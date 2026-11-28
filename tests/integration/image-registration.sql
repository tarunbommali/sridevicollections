begin;

insert into auth.users (id) values ('81000000-0000-4000-8000-000000000001');
insert into public.admin_profiles (id, full_name, is_active)
values ('81000000-0000-4000-8000-000000000001', 'Image Test Admin', true);
insert into public.categories (id, name, slug)
values ('81000000-0000-4000-8000-000000000002', 'Image test', 'image-test');
insert into public.products (id, sku, name, slug, category_id)
values ('81000000-0000-4000-8000-000000000003', 'TEST-IMAGE', 'Image test product', 'image-test-product',
  '81000000-0000-4000-8000-000000000002');
insert into public.image_upload_sessions (id, product_id, admin_id, expected_public_id, expires_at)
values ('81000000-0000-4000-8000-000000000004', '81000000-0000-4000-8000-000000000003',
  '81000000-0000-4000-8000-000000000001', 'fixture/image-test', now() + interval '10 minutes');

set local role authenticated;
select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000001', true);

do $$
declare
  product_id uuid := '81000000-0000-4000-8000-000000000003';
  session_id uuid := '81000000-0000-4000-8000-000000000004';
  registered public.product_images;
  retry public.product_images;
begin
  registered := public.register_product_image(product_id, session_id, null, 'fixture/image-test',
    'image-test-asset', 'https://res.cloudinary.com/fixture/image/upload/image-test.jpg', null, 100, 100, 1000, 'jpg');
  retry := public.register_product_image(product_id, session_id, null, 'fixture/image-test',
    'image-test-asset', 'https://res.cloudinary.com/fixture/image/upload/image-test.jpg', null, 100, 100, 1000, 'jpg');
  if not registered.is_primary or retry.id is distinct from registered.id then
    raise exception 'Registration did not create one primary image on retry';
  end if;
  if not exists (select 1 from public.image_upload_sessions where id = session_id and status = 'completed') then
    raise exception 'Image registration did not complete the upload session';
  end if;
end $$;

reset role;
insert into public.image_cleanup_jobs (public_id, asset_id, delivery_type)
values ('fixture/cleanup-test', 'cleanup-test-asset', 'upload');
set local role service_role;

do $$
begin
  update public.image_cleanup_jobs set status = 'completed' where public_id = 'fixture/cleanup-test';
  if not found then raise exception 'Cleanup role could not update the job'; end if;
end $$;

rollback;
