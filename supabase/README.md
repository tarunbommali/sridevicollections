# Supabase Migrations & Launch Setup

## 1. Apply Migrations

Promotions require `20261127060503_promotional_announcements.sql`. It adds scheduled announcements, a coupon discount cap, and an admin-only coupon save function that updates targets atomically. Run `psql -v ON_ERROR_STOP=1 -f tests/integration/promotions.sql` against a disposable database to check scheduling, permissions, and target rollback.
Run the SQL files in `supabase/migrations/` in exact filename order, either via Supabase CLI:

```bash
npx supabase login
npx supabase link --project-ref YOUR_DEV_PROJECT_REF
npx supabase db push --remote --dry-run
npx supabase db push --remote
```

or by running each file in order inside the Supabase SQL Editor.

With all migrations applied to a disposable local database, verify the import transaction with `psql -v ON_ERROR_STOP=1 -f tests/integration/product-import.sql` and opening stock and corrections with `psql -v ON_ERROR_STOP=1 -f tests/integration/counted-stock.sql`. The inventory page requires the `counted_stock` migration for opening stock and corrections.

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
