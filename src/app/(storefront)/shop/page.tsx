import { Suspense } from "react";
import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { LocalizedCategoryName, LocalizedText } from "@/components/shared/localized-text";
import { CatalogueBrowser } from "@/features/storefront/components/catalogue-browser";
import { ShopSkeleton } from "@/features/storefront/components/shop-skeleton";
import { CategoryTiles } from "@/features/storefront/components/mobile-shopping";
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
  const [store, categoryRows] = await Promise.all([getPublicStoreInfo(), categories]);
  const category = categoryRows.find(({ slug }) => slug === query.category?.toLowerCase());
  const shopLabel = <LocalizedText section="shopping" field="shop" />;
  const currentLabel = browsingCategories
    ? <LocalizedText section="nav" field="categories" />
    : category ? <LocalizedCategoryName slug={category.slug} name={category.name} /> : shopLabel;

  return (
    <StorefrontShell
      location={store?.address}
      whatsappNumber={store?.whatsapp_number}
      showFooter={false}
      browsingCategories={browsingCategories}
      mobileShopSearch={browsingCategories ? undefined : query.search ?? ""}
    >
      <h1 className="sr-only">{currentLabel}</h1>
      <Breadcrumb items={browsingCategories || category
        ? [{ label: shopLabel, href: "/shop" }, { label: currentLabel }]
        : [{ label: currentLabel }]} />
      <Suspense fallback={<ShopSkeleton />}>
        <ShopResults catalogue={catalogue} categories={categoryRows} browsingCategories={browsingCategories} />
      </Suspense>
    </StorefrontShell>
  );
}

async function ShopResults({ catalogue, categories, browsingCategories }: {
  catalogue: ReturnType<typeof listPublicCatalogue>;
  categories: Awaited<ReturnType<typeof listPublicCategories>>;
  browsingCategories: boolean;
}) {
  const result = await catalogue;
  return (
    <>
      {browsingCategories && (
        <div className="md:hidden">
          <CategoryTiles hideHeading categories={categories} images={Object.fromEntries(
            result.items.flatMap((item) => item.primaryImageUrl ? [[item.categorySlug, item.primaryImageUrl]] : []),
          )} />
        </div>
      )}
      <div className={browsingCategories ? "hidden md:block" : undefined}>
        <CatalogueBrowser
          items={result.items}
          categories={categories}
          total={result.total}
          page={result.page}
          totalPages={result.totalPages}
          basePath="/shop"
        />
      </div>
    </>
  );
}
