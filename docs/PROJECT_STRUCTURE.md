# Project structure
```
src/app/(storefront)/
src/app/admin/
src/app/api/v1/
src/components/{ui,shared,layouts}/
src/features/{auth,products,categories,inventory,pricing,discounts,coupons,cart,checkout,delivery,comparisons,combos,images,imports,exports,analytics,revenue,settings,whatsapp}/
src/lib/{supabase,cloudinary,auth,api,errors,validation}/
src/i18n/dictionaries/{en,te}.json
src/config/
src/types/database.types.ts
supabase/{migrations,functions,tests}/
tests/{unit,integration,e2e,fixtures}/
```
Feature folders contain components, hooks, services, repositories, schemas, utilities and types only as needed. Server-only credentials isolated. React Context + useReducer for cart proposed; localStorage slc-cart-v1. ExcelJS/PapaParse proposed. Strict TypeScript; npm lockfile; no Express, Prisma, Redux or unnecessary abstractions. Scripts dev/build/start/lint/typecheck/test/test:integration/test:e2e. Git feature branches and reviewed main merges.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
