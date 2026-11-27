create function public.set_admin_payment_qr(
  p_session_id uuid,
  p_public_id text,
  p_asset_id text
) returns public.store_settings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin uuid := (select auth.uid());
  v_old public.store_settings;
  v_saved public.store_settings;
  v_session public.image_upload_sessions;
begin
  if v_admin is null or not (select public.is_admin()) then
    raise exception 'Active admin access required' using errcode = '42501';
  end if;

  select * into strict v_old from public.store_settings where id = 1 for update;

  if p_session_id is not null then
    select * into v_session
    from public.image_upload_sessions
    where id = p_session_id and admin_id = v_admin and purpose = 'payment_qr'
    for update;
    if not found or p_public_id is distinct from v_session.expected_public_id
      or nullif(btrim(p_asset_id), '') is null then
      raise exception 'Invalid QR upload session' using errcode = '22023';
    end if;
    if v_session.status = 'completed' and v_old.payment_qr_public_id = p_public_id
      and v_old.payment_qr_asset_id = p_asset_id then
      return v_old;
    end if;
    if v_session.status <> 'pending' or v_session.expires_at <= now() then
      raise exception 'QR upload session expired or already used' using errcode = '22023';
    end if;
  elsif p_public_id is not null or p_asset_id is not null then
    raise exception 'QR replacement requires an upload session' using errcode = '22023';
  elsif v_old.payment_qr_public_id is null and v_old.payment_qr_asset_id is null then
    return v_old;
  end if;

  update public.store_settings
  set payment_qr_public_id = p_public_id, payment_qr_asset_id = p_asset_id
  where id = 1 returning * into v_saved;

  if p_session_id is not null then
    update public.image_upload_sessions set status = 'completed' where id = p_session_id;
  end if;

  if v_old.payment_qr_public_id is not null
    and v_old.payment_qr_public_id is distinct from p_public_id then
    insert into public.image_cleanup_jobs (public_id, asset_id, delivery_type)
    values (v_old.payment_qr_public_id, v_old.payment_qr_asset_id, 'authenticated');
  end if;

  insert into public.admin_audit_logs (admin_id, action, entity_type, entity_id, previous_values, new_values)
  values (v_admin, case when p_session_id is null then 'remove_payment_qr' else 'replace_payment_qr' end,
    'store_settings', '1', jsonb_build_object('payment_qr_public_id', v_old.payment_qr_public_id),
    jsonb_build_object('payment_qr_public_id', p_public_id));

  return v_saved;
end
$$;

revoke all on function public.set_admin_payment_qr(uuid, text, text) from public, anon;
grant execute on function public.set_admin_payment_qr(uuid, text, text) to authenticated;
