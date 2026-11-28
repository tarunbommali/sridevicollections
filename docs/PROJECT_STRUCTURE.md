# Project structure

| Path | Responsibility |
|---|---|
| `src/app/(storefront)/` | Public routes, route loading and fallback states |
| `src/app/admin/` | Admin pages and navigation |
| `src/app/api/v1/` | Public, admin, health and maintenance handlers |
| `src/app/globals.css` | Palette, typography and shared storefront layout utilities |
| `src/components/layouts/` | Storefront shell, desktop navigation and footer map |
| `src/components/{ui,shared,feedback}/` | Shared controls, localized labels, search and feedback |
| `src/features/storefront/` | Public catalogue queries, filters, cards, detail gallery, recommendations, mobile navigation and website sharing |
| `src/features/store-information/` | Bilingual information and policy content |
| `src/features/{cart,checkout,pricing,whatsapp}/` | Browser cart, preview reuse, checkout validation, pricing and WhatsApp draft generation |
| `src/features/{auth,products,categories,inventory,combos,images,branding}/` | Admin access, catalogue, stock, media and branding tools |
| `src/features/{discounts,coupons,announcements,comparisons}/` | Sales campaigns, coupons, banners and verified comparison data |
| `src/features/{imports,exports,analytics,revenue,delivery,settings}/` | Spreadsheets, reporting and store configuration |
| `src/config/`, `src/i18n/dictionaries/` | Environment, storefront defaults and English/Telugu copy |
| `src/lib/`, `src/proxy.ts` | Platform clients, API responses, validation helpers and session refresh |
| `src/types/database.generated.ts`, `src/types/database.types.ts` | Generated schema types and application RPC argument annotations |
| `supabase/migrations/`, `supabase/seed.sql`, `supabase/config.jsonc` | MVP baseline, subsequent versioned changes, optional starter categories and local configuration |
| `public/` | Logo, hero artwork, fonts and their license, and external service marks |
| `tests/{unit,integration,e2e}/` | Vitest, standalone SQL checks and Playwright specs |

Keep feature-specific components, schemas and services with the feature that owns the behavior. The public and session-backed Supabase clients live in [`src/lib/server.ts`](../src/lib/server.ts). Browser components submit data through the app's route handlers or server actions. Keep secret credentials in server modules. See the [README](../README.md) for local setup.
