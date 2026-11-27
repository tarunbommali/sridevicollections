# Supabase Migrations & Launch Setup

## 1. Apply Migrations
Run the SQL files in `supabase/migrations/` in exact filename order (`20261126000001` through `20261126000014`), either via Supabase CLI:

```bash
npx supabase login
npx supabase link --project-ref YOUR_DEV_PROJECT_REF
npx supabase db push --remote --dry-run
npx supabase db push --remote
```

or by running each file in order inside the Supabase SQL Editor.

To verify the import transaction on a disposable local database with all migrations applied, run `psql -v ON_ERROR_STOP=1 -f tests/integration/product-import.sql` with your local connection configured.

## 2. Provision Initial Admin
1. Disable public signups in Supabase Auth settings.
2. Create the admin user in **Authentication -> Users**.
3. Insert the matching active profile row in SQL Editor:

```sql
insert into public.admin_profiles (id, full_name, is_active)
values ('<AUTH_USER_UUID>', 'Store Owner', true)
on conflict (id) do update set is_active = true;
```

## 3. Owner UAT & Launch Checklist
- [ ] Verify physical stock counts and prices (import as `draft`, review, then publish).
- [ ] Configure real WhatsApp number, store hours, and delivery zones in `/admin/settings`.
- [ ] Upload private payment QR via `/api/v1/admin/settings/payment-qr` (authenticated Cloudinary delivery).
- [ ] Verify `ordering_enabled` remains `false` until owner UAT passes, then enable ordering.
