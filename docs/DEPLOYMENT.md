# Deployment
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
