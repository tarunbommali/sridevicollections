# Deployment runbook

The repository supports Vercel hosting, Supabase PostgreSQL and Auth, and Cloudinary asset delivery. Keep development, previews and production isolated. Treat the project link, domains, environment variables, applied migrations and ordering status as release inputs to verify before changing anything.

## Recorded rollout history

- The owner chose a fresh Mumbai database, `sridevi_collections_db` (`zplmbeirbneqqopyciiv`), without transferring Seoul catalogue data. The Seoul project (`brbmlkbszffpwkuzhmxe`) was the earlier environment.
- The recorded Mumbai setup applied the foundation through image RPC migrations, seeded categories and store settings, and provisioned an active admin. The runbook later recorded the import migration and an authenticated preview that created no product.
- The November 27, 2026 rollout notes record applying and verifying variant management and counted stock in Mumbai. A prior inspection found the inventory RPC migration missing. The pre-baseline migration chain is available at commit `c072884` in Git. The notes do not establish which changes the hosted database currently contains.
- The earlier Vercel verification recorded the `tarunbommali/sridevicollections` repository on the project serving `sridevicollections-sage.vercel.app`. A different local Vercel link and requested domain were noted during setup. Confirm the project, team, domain and environment mapping before deployment.

## Release checklist

1. Verify the target Vercel project and approved branch or commit. Confirm the deployment URL and set environment-specific values from [`.env.example`](../.env.example). Set `NEXT_PUBLIC_STOREFRONT_URL` to the approved public URL for promotional messages.
2. Verify the Supabase project and migration history. Apply the MVP baseline to an empty project. For projects already on the baseline, review backups and a dry run before applying approved follow-up migrations. For projects on the development chain, complete the cutover below first. Disable public signups and verify active admin access. See the [Supabase setup guide](../supabase/README.md).
3. Verify the Cloudinary credentials, signed product upload, authenticated QR asset delivery and product-image accessibility. If scheduling image cleanup, verify the authenticated POST request and the scheduler’s database permissions.
4. Run the applicable [release tests](TEST_CASES.md). Verify the built storefront on mobile and desktop. Confirm the cart and checkout actions, pricing, fulfillment, manual WhatsApp flow, bilingual sharing, admin authentication and guest denial.
5. Import verified inventory as drafts and review it before publishing. Verify contact details, store hours, delivery zones and fees, payment QR and approved policy copy. Enable ordering after owner acceptance.
6. After an authorized application deployment, verify `GET /api/v1/health`, then smoke-test real storefront data and admin login. The health response confirms the route is running. Verify external services separately.

## Operations and recovery

Monitor image cleanup, scheduled promotions and access changes. Export inventory periodically and review stock against the physical count. Protect backups and rehearse recovery in an isolated environment. Roll back to a compatible application version when appropriate and favor corrective migrations for schema issues. Reconcile stock before any database restore and obtain approval before production changes.

Cart validation supports regular checkout on databases that predate the gift-packing migration. Apply the reviewed `20261130100000_gift_packing.sql` migration before enabling gift packing on the target.

Current local verification is recorded in [Test cases](TEST_CASES.md). Historical rollout observations do not establish the live state of a new release.

## Cutover for an existing Supabase database

The baseline release changes only the repository. Before a hosted cutover, identify the exact project, export its schema and migration history read-only, and capture a restorable data backup. Compare tables, columns, constraints, indexes, functions, triggers, RLS, grants, application-owned storage configuration and essential settings with the baseline. Review the image cleanup service grant separately. Resolve differences with reviewed forward SQL and rehearse the reconciliation against a disposable copy.

After owner approval, reconcile migration history only when the deployed schema matches the baseline. Verify the migration list and that a dry run proposes only expected future changes. Running the baseline against an existing database or resetting a hosted database can destroy or conflict with existing state. Keep the backup and reconciliation record with the release.

<details>
<summary>Development migrations retired at the MVP baseline</summary>

To recover an individual file, use `git show c072884:supabase/migrations/<filename>`.

```text
20261126000001_enums_and_auth.sql
20261126000002_catalogue.sql
20261126000003_inventory.sql
20261126000004_promotions.sql
20261126000005_settings_and_revenue.sql
20261126000006_media_and_audit.sql
20261126000007_indexes.sql
20261126000008_rpc_and_views.sql
20261126000009_grants_and_rls.sql
20261126000010_seed.sql
20261126000011_image_rpc.sql
20261126000012_inventory_rpc.sql
20261126000013_product_import.sql
20261126000014_variant_management.sql
20261127000001_import_selling_price.sql
20261127035548_counted_stock.sql
20261127060503_promotional_announcements.sql
20261127070000_restrict_private_store_reads.sql
20261127070100_atomic_payment_qr.sql
20261127080000_atomic_admin_writes.sql
20261127080100_combo_component_expiry.sql
20261127090000_google_sheets_import_setting.sql
20261127170735_storefront_sharing.sql
```

</details>
