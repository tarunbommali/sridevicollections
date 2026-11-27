# Supabase setup and verification

Use a development or disposable project for schema setup and SQL checks. The ordered files in [`migrations/`](migrations/) define the schema.

## Apply migrations

Link the intended development project, review the dry run, then apply the reviewed migrations.

```bash
npx supabase login
npx supabase link --project-ref YOUR_DEV_PROJECT_REF
npx supabase db push --remote --dry-run
npx supabase db push --remote
```

If applying migrations through the SQL Editor, run the files in filename order and verify the project’s recorded migration history before later CLI use. The recent migrations cover product import with separate selling price and MRP, variant management, counted stock, and promotions with coupon caps. See [Database design](../docs/DATABASE_DESIGN.md) and the [deployment runbook](../docs/DEPLOYMENT.md).

## Provision an admin

1. Disable public signup in the target project’s Auth settings.
2. Create the administrator in **Authentication → Users**.
3. Insert or activate the corresponding profile using the user’s actual Auth UUID.

```sql
insert into public.admin_profiles (id, full_name, is_active)
values ('<AUTH_USER_UUID>', 'Store Owner', true)
on conflict (id) do update set is_active = true;
```

Verify that the active admin can sign in and that guest and inactive access are denied. Configure the application with the project URL and publishable key. Keep server credentials out of browser environment variables.

## Verify database behavior

Run the standalone SQL tests from the repository root against a disposable database with the full migration chain. Set `TEST_DATABASE_URL` to that disposable target.

```bash
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/integration/variant-management.sql
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/integration/counted-stock.sql
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/integration/product-import.sql
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/integration/promotions.sql
```

## Owner acceptance

Verify product stock, prices and expiry before publishing. Configure WhatsApp, fulfillment and delivery zones in **Settings**. Verify the public contact, address and hours against the store records. Confirm private QR delivery and keep ordering disabled until the owner signs off. Follow the [release checklist](../docs/DEPLOYMENT.md) before operating on production.
