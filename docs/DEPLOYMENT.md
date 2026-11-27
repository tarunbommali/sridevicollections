# Deployment
## Fresh Mumbai setup
- The owner chose a fresh start with `sridevi_collections_db` (`zplmbeirbneqqopyciiv`, Mumbai). Do not transfer data from Seoul.
- Migrations 01–11 were applied to Mumbai, including the category and store settings seed. A confirmed Auth user was granted active admin access.
- Vercel production uses Mumbai. Migration `20261126000013_product_import` was applied after a missing import function was identified. An authenticated preview returned a draft action without persisting products.
- On November 27, 2026, the variant-management and counted-stock migrations were applied and verified on the Mumbai project. The last inspection before applying variant management found that the migration 12 stock adjustment RPC was missing. Check the current migration history before the next rollout.

## Initial rollout notes (before the fresh Mumbai setup)
- Requested database region: Mumbai (`ap-south-1`), organization `sridevistore`.
- Existing linked database `brbmlkbszffpwkuzhmxe` is in Seoul (`ap-northeast-2`). Mumbai project creation is blocked by the account's active free-project limit; no new project or migration has been applied.
- Read-only preflight found 119 products, 119 variants, one Auth user, and one active admin. Preserve these records and all related catalogue/settings data during the region transfer; a fresh schema alone is insufficient.
- Requested production target: `sridevicollections.vercel.app`, repository `tarunbommali/sridevicollections`. The local `.vercel` link points to a different project (`sridevi-ladies-corner`); verify the intended Vercel project/team before deploying.
- Vercel team access is now authorized. Verified project `prj_3P4V7zGL3UWqAP8EheqLlrN11A0s` in team `team_Z5A1MXNgyuLqhZVQV1YxVfBK` is connected to the requested repository at commit `4288721c3f58d6c846e8137035c7a4feaecce11f`. Its verified domain is `sridevicollections-sage.vercel.app`; the supplied `sridevicollections.vercel.app` is not attached to this project.
- After provisioning: inspect existing data and Auth users, plan their transfer before switching endpoints, apply the reviewed schema, disable public signups, configure the production site URL, and provision an active admin. Do not pause the existing database without owner approval.
- Auth uses server-verified users plus active `admin_profiles` membership on pages and APIs. Session middleware preserves refreshed cookies on redirects and forwards SSR cache headers; admin responses are not cached.
- Local validation: 81 tests passed, TypeScript passed, lint passed with one pre-existing unused-import warning in a skill script. Production build was attempted twice but failed with Windows `EPERM` creating directories under `.next`; E2E has not run for this change. No deployment or database migration has been performed.

GitHub private repository; Vercel commercial-use eligible plan; separate Supabase and Cloudinary development/production resources. Verify current pricing and limits before purchase. No custom domain required.
## Setup
1. Configure provider accounts and MFA.
2. Create development Supabase project; disable public signup.
3. Run npm ci; npx supabase login; npx supabase link --project-ref DEVELOPMENT_REF; npx supabase db push --dry-run; review then db push.
4. Generate types: npx supabase gen types typescript --project-id DEVELOPMENT_REF --schema public > src/types/database.types.ts
5. Provision admin auth user and matching active admin_profiles row.
6. Configure signed Cloudinary uploads and authenticated QR delivery.
7. Import GitHub repo into Vercel, set environment variables, isolate preview from production.
8. Review migrations and backup before linking production and applying migrations.
9. Run lint, typecheck, unit/integration/E2E and build; smoke test production.
10. Import verified inventory as drafts, review and publish; configure real delivery fees, phone, QR and hours. Enable ordering only after owner approval.
## Operations
Daily image cleanup; runtime discount expiry; weekly inventory export and usage review; monthly dependency/access review. Proposed daily database backups and restore test; provider capabilities vary. Protect backups. Roll back compatible application deployment; corrective migrations preferred; reconcile stock before restoring database. Never reset production. No customer details in logs.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
