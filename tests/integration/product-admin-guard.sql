-- Run against a disposable database with all migrations applied.
begin;

insert into auth.users (id) values
  ('72400000-0000-4000-8000-000000000001'),
  ('72400000-0000-4000-8000-000000000002'),
  ('72400000-0000-4000-8000-000000000003');
insert into public.admin_profiles (id, full_name, is_active) values
  ('72400000-0000-4000-8000-000000000002', 'Inactive Test Admin', false),
  ('72400000-0000-4000-8000-000000000003', 'Active Test Admin', true);

do $$
begin
  if has_function_privilege('anon', 'public.is_active_admin(uuid)', 'execute')
    or has_function_privilege('authenticated', 'public.is_active_admin(uuid)', 'execute')
    or has_function_privilege('service_role', 'public.is_active_admin(uuid)', 'execute') then
    raise exception 'The internal admin guard must not be exposed to API roles';
  end if;
end;
$$;

set local role authenticated;
do $$
declare
  subject text;
  fixture_id constant uuid := '72400000-0000-4000-8000-000000000004';
begin
  foreach subject in array array[
    '',
    '72400000-0000-4000-8000-000000000001',
    '72400000-0000-4000-8000-000000000002'
  ] loop
    perform set_config('request.jwt.claim.sub', subject, true);
    begin
      perform public.import_json_products('[]'::jsonb, fixture_id);
      raise exception 'Unauthorized JSON import succeeded';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.merge_draft_product(fixture_id, fixture_id, fixture_id, '{}'::jsonb, false);
      raise exception 'Unauthorized draft merge passed the admin guard';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.convert_draft_to_variant(fixture_id, fixture_id, 'Test variant', '{}'::jsonb);
      raise exception 'Unauthorized draft conversion passed the admin guard';
    exception when insufficient_privilege then null;
    end;
  end loop;

  perform set_config('request.jwt.claim.sub', '72400000-0000-4000-8000-000000000003', true);
  perform public.import_json_products('[]'::jsonb, fixture_id);
  begin
    perform public.merge_draft_product(fixture_id, fixture_id, fixture_id, '{}'::jsonb, false);
    raise exception 'Draft merge accepted identical product IDs';
  exception when raise_exception then
    if sqlerrm <> 'Source and target products must be different.' then raise; end if;
  end;
  begin
    perform public.convert_draft_to_variant(fixture_id, fixture_id, 'Test variant', '{}'::jsonb);
    raise exception 'Draft conversion accepted identical product IDs';
  exception when raise_exception then
    if sqlerrm <> 'Source and parent products must be different.' then raise; end if;
  end;
end;
$$;

rollback;
