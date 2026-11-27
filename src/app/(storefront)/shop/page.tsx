import { Suspense } from "react";
import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { CatalogueBrowser } from "@/features/storefront/components/catalogue-browser";
import { ShopSkeleton } from "@/features/storefront/components/shop-skeleton";
import { MobileCategoryTiles } from "@/features/storefront/components/mobile-shopping";
import { catalogueQuerySchema, type CatalogueQuery } from "@/features/storefront/schemas";
import {
  getPublicStoreInfo,
  listPublicCatalogue,
  listPublicCategories,
} from "@/features/storefront/service";

export const instant = false;

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParams;
  const flatParams: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawParams)) {
    if (typeof v === "string") flatParams[k] = v;
  }

  const parsedQuery = catalogueQuerySchema.safeParse(flatParams);
  const query: Partial<CatalogueQuery> = parsedQuery.success ? parsedQuery.data : {};
  const browsingCategories = flatParams.view === "categories";

  const categories = listPublicCategories();
  const catalogue = listPublicCatalogue(query, categories);
  const store = await getPublicStoreInfo();

  return (
    <StorefrontShell
      location={store?.address}
      whatsappNumber={store?.whatsapp_number}
      showFooter={false}
      browsingCategories={browsingCategories}
      mobileShopSearch={browsingCategories ? undefined : query.search ?? ""}
    >
      <Suspense fallback={<ShopSkeleton />}>
        <ShopResults catalogue={catalogue} categories={categories} browsingCategories={browsingCategories} />
      </Suspense>
    </StorefrontShell>
  );
}

async function ShopResults({ catalogue, categories, browsingCategories }: {
  catalogue: ReturnType<typeof listPublicCatalogue>;
  categories: ReturnType<typeof listPublicCategories>;
  browsingCategories: boolean;
}) {
  const [result, categoryRows] = await Promise.all([catalogue, categories]);
  return (
    <>
      {browsingCategories && <MobileCategoryTiles categories={categoryRows} images={Object.fromEntries(
        result.items.flatMap((item) => item.primaryImageUrl ? [[item.categorySlug, item.primaryImageUrl]] : []),
      )} />}
      <div className={browsingCategories ? "hidden md:block" : undefined}>
        <CatalogueBrowser
          items={result.items}
          categories={categoryRows}
          total={result.total}
          page={result.page}
          totalPages={result.totalPages}
          basePath="/shop"
        />
      </div>
    </>
  );
}
