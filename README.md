# Sridevi Collections
Mobile-first local retail catalogue with WhatsApp ordering and admin inventory management for **Sridevi Collections, Govindapuram, Srikakulam** (English / Telugu).

## Status
Phases 1–11 are implemented and verified locally (`lint`, `typecheck`, 60 unit tests across 13 files, and `next build --webpack`). Phase 12 (remote infrastructure provisioning, verified physical inventory, and owner UAT) requires environment credentials and owner sign-off.

## Stack
Next.js 16 (App Router), TypeScript (strict), React 19, Tailwind CSS v4, shadcn/ui, Supabase (`@supabase/supabase-js`, `@supabase/ssr`), Cloudinary signed uploads, ExcelJS + PapaParse, Zod, Vitest, Playwright, GitHub Actions CI, and Vercel.

Edit [storefront settings](src/config/storefront.ts) to update the default address, footer description, or Google Maps URLs. Leave the map URLs empty to generate them from the displayed address. A custom address supplied by the store settings is displayed as entered.

## Local Development Setup
1. Install Node.js LTS and Git.
2. Install dependencies:
   ```bash
   npm ci
   ```
3. Copy `.env.example` to `.env.local` and configure:
   - `NEXT_PUBLIC_APP_URL`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `CRON_SECRET`
4. Apply reviewed migrations in `supabase/migrations/` (`20261126000001` through `20261126000014`) to your development Supabase project (see [supabase/README.md](supabase/README.md)).
5. Provision your admin user in Supabase Auth and insert a matching active row in `public.admin_profiles`.
6. Start the dev server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` and `/admin/login`.

## Verification Commands
```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e   # Requires: npx playwright install
```

## Documentation Index
- [PRD](docs/PRD.md)
- [SYSTEM_DESIGN](docs/SYSTEM_DESIGN.md)
- [DATABASE_DESIGN](docs/DATABASE_DESIGN.md)
- [BUSINESS_RULES](docs/BUSINESS_RULES.md)
- [API_DESIGN](docs/API_DESIGN.md)
- [UI_UX_SPECIFICATION](docs/UI_UX_SPECIFICATION.md)
- [IMAGE_MANAGEMENT](docs/IMAGE_MANAGEMENT.md)
- [PROJECT_STRUCTURE](docs/PROJECT_STRUCTURE.md)
- [SECURITY](docs/SECURITY.md)
- [TEST_CASES](docs/TEST_CASES.md)
- [IMPLEMENTATION_PLAN](docs/IMPLEMENTATION_PLAN.md)
- [DEPLOYMENT](docs/DEPLOYMENT.md)
