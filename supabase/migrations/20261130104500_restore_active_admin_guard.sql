-- Internal compatibility guard for the RPCs introduced in 20261128113000.
create or replace function public.is_active_admin(uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce($1 = (select auth.uid()), false)
     and (select public.is_admin());
$$;

-- The three callers run with the migration owner's privileges.
revoke all on function public.is_active_admin(uuid) from public, anon, authenticated, service_role;
