-- Phase 4: Transactional product image registration (max 4 images, idempotent retry, primary promotion)

create or replace function public.register_product_image(
  p_product_id uuid,
  p_session_id uuid,
  p_variant_id uuid,
  p_cloudinary_public_id text,
  p_asset_id text,
  p_secure_url text,
  p_alt_text text,
  p_width integer,
  p_height integer,
  p_file_size_bytes integer,
  p_format text,
  p_replace_image_id uuid default null
)
returns public.product_images
language plpgsql
security definer
set search_path = ''
as $$
declare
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

  -- Idempotent finalize retry: return existing image if same product + public_id
  select *
  into v_existing
  from public.product_images
  where cloudinary_public_id = p_cloudinary_public_id
  limit 1;

  if found then
    if v_existing.product_id <> p_product_id then
      raise exception 'Image public_id already belongs to another product' using errcode = '23505';
    end if;
    return v_existing;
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
$$;

revoke all on function public.register_product_image(
  uuid, uuid, uuid, text, text, text, text, integer, integer, integer, text, uuid
) from public;

grant execute on function public.register_product_image(
  uuid, uuid, uuid, text, text, text, text, integer, integer, integer, text, uuid
) to authenticated;
