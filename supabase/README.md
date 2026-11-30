# Supabase setup and migration workflow

[`migrations/20261128041155_mvp_baseline.sql`](migrations/20261128041155_mvp_baseline.sql) defines the finished MVP for a fresh Supabase project. [`seed.sql`](seed.sql) adds the 12 approved starter categories. The baseline creates the required singleton settings row with ordering disabled. [`config.jsonc`](config.jsonc) configures the local stack. SQL migrations are the schema source of truth.

## Fresh project

Use Supabase CLI 3.4.0. Create a new empty Supabase project, disable public signups in its Auth settings, and verify the project ref before applying anything. Include `--include-seed` on both push commands if you want the starter categories.

```bash
npx supabase@3.4.0 login
npx supabase@3.4.0 db push --remote=YOUR_FRESH_PROJECT_REF --dry-run
npx supabase@3.4.0 db push --remote=YOUR_FRESH_PROJECT_REF
npx supabase@3.4.0 migration list --remote=YOUR_FRESH_PROJECT_REF
```

1. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the application environment. Keep the optional `SUPABASE_SERVICE_ROLE_KEY` for scheduled image cleanup on the server. See [`.env.example`](../.env.example) for the full settings.
2. Create the administrator in **Authentication → Users**, then insert an active profile using the actual Auth UUID. Verify sign-in and inactive and guest access.
3. Configure Cloudinary for product images, category thumbnails, and the private payment QR. This MVP has no app-owned Supabase Storage buckets or policies to provision.
4. Configure verified store details, WhatsApp, and fulfillment. Import the catalogue through Products using CSV, Excel, or a saved Google Sheet. Review drafts, stock, prices, and expiry before publishing or enabling ordering.

```sql
insert into public.admin_profiles (id, full_name, is_active)
values ('<AUTH_USER_UUID>', 'Store Owner', true)
on conflict (id) do update set is_active = true;
```

## Local development and verification

Start from the repository root with Docker running. `db reset` below rebuilds the disposable local database and loads the optional seed.

```bash
npx supabase@3.4.0 start
npx supabase@3.4.0 db reset
npx supabase@3.4.0 migration list
npx supabase@3.4.0 gen types typescript --schema public > src/types/database.generated.ts
npx supabase@3.4.0 db advisors --type all --level warn
```

Use a shell that writes UTF-8 for the type generation command. Keep the application type aliases and nullable RPC argument annotations in [`database.types.ts`](../src/types/database.types.ts). Run the SQL files in [`tests/integration/`](../tests/integration/) with `psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f <file.sql>` against a disposable database. See [test cases](../docs/TEST_CASES.md) for coverage and results.

## Future changes and deployed projects

Keep the MVP baseline immutable. Create each change with `npx supabase@3.4.0 migration new <name>`. Enable RLS and grant only the intended roles access to new API tables and functions. Test a fresh local replay and the upgrade from the previous version, regenerate types, and document the change and its rollout in the same PR. For a project already on the baseline, use `migration list` and a `db push --dry-run` against the explicit project ref before an approved push.

For a database still on the development history, the old files are available in Git. Before cutover, back up data and migration records, compare the deployed schema and privileges with the baseline, resolve differences, and obtain approval for a separate migration-history reconciliation. See the [deployment runbook](../docs/DEPLOYMENT.md).

If JSON import, draft merge, or draft-to-variant conversion reports that `public.is_active_admin(uuid)` is missing, apply the pending [admin guard repair migration](migrations/20261130104500_restore_active_admin_guard.sql) to the verified environment through the normal migration workflow. The guard delegates to the baseline `public.is_admin()`. The [product admin SQL check](../tests/integration/product-admin-guard.sql) exercises all three RPCs with authenticated users of different roles.

The original error reproduced on disposable PostgreSQL 17.5 with local Auth fixtures. All eight SQL checks passed after the repair.
