# Deployment runbook

The repository supports Vercel hosting, Supabase PostgreSQL and Auth, and Cloudinary asset delivery. Keep development, previews and production isolated. Treat the project link, domains, environment variables, applied migrations and ordering status as release inputs to verify before changing anything.

## Recorded rollout history

- The owner chose a fresh Mumbai database, `sridevi_collections_db` (`zplmbeirbneqqopyciiv`), without transferring Seoul catalogue data. The Seoul project (`brbmlkbszffpwkuzhmxe`) was the earlier environment.
- The recorded Mumbai setup applied the foundation through image RPC migrations, seeded categories and store settings, and provisioned an active admin. The runbook later recorded the import migration and an authenticated preview that created no product.
- The November 27, 2026 rollout notes record applying and verifying variant management and counted stock in Mumbai. A prior inspection found the inventory RPC migration missing. Verify the actual migration history against every file in [`supabase/migrations/`](../supabase/migrations/) before a release. The newest local migration adds promotional announcements and coupon caps.
- The earlier Vercel verification recorded the `tarunbommali/sridevicollections` repository on the project serving `sridevicollections-sage.vercel.app`. A different local Vercel link and requested domain were noted during setup. Confirm the project, team, domain and environment mapping before deployment.

## Release checklist

1. Verify the target Vercel project and approved branch or commit. Confirm the deployment URL and set environment-specific values from [`.env.example`](../.env.example).
2. Verify the Supabase project and migration history. Review a dry run and available backups before applying approved pending changes. Disable public signups and verify active admin access. See the [Supabase setup guide](../supabase/README.md).
3. Verify the Cloudinary credentials, signed product upload, authenticated QR asset delivery and product-image accessibility. If scheduling image cleanup, verify the authenticated POST request and the scheduler’s database permissions.
4. Run the applicable [release tests](TEST_CASES.md). Verify the built storefront on mobile and desktop. Confirm the cart and checkout actions, pricing, fulfillment, manual WhatsApp flow, admin authentication and guest denial.
5. Import verified inventory as drafts and review it before publishing. Verify contact details, store hours, delivery zones and fees, payment QR and approved policy copy. Enable ordering after owner acceptance.
6. After an authorized application deployment, verify `GET /api/v1/health`, then smoke-test real storefront data and admin login. The health response confirms the route is running. Verify external services separately.

## Operations and recovery

Monitor image cleanup, scheduled promotions and access changes. Export inventory periodically and review stock against the physical count. Protect backups and rehearse recovery in an isolated environment. Roll back to a compatible application version when appropriate and favor corrective migrations for schema issues. Reconcile stock before any database restore and obtain approval before production changes.

Current local verification is recorded in [Test cases](TEST_CASES.md). Historical rollout observations do not establish the live state of a new release.
