# Project structure
```
src/app/(storefront)/
src/app/admin/
src/app/api/v1/
src/components/{ui,shared,layouts,feedback}/
src/features/{auth,products,categories,inventory,pricing,discounts,coupons,cart,checkout,delivery,comparisons,combos,images,imports,exports,analytics,revenue,settings,whatsapp}/
src/lib/{api,cloudinary,errors,validation}/
src/i18n/dictionaries/{en,te}.json
src/config/
src/types/database.types.ts
supabase/migrations/
tests/{unit,integration,e2e}/
```
Keep components, schemas, and services with their owning feature. Supabase clients use `src/lib/client.ts` and `src/lib/server.ts`, and server credentials stay in server modules. React Context and a reducer manage the local cart. ExcelJS reads XLSX files and PapaParse reads CSV files. See the [README](../README.md) for setup and verification commands.
