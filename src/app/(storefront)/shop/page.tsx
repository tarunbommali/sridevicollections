import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { LocalizedCategoryName, LocalizedText } from "@/components/shared/localized-text";
import { CatalogueBrowser } from "@/features/storefront/components/catalogue-browser";
import { CategoryTiles } from "@/features/storefront/components/mobile-shopping";
import { readShopQuery } from "@/features/storefront/shop-filters";
import {
  getPublicStoreInfo,
  listCategoryFallbackImages,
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

  const query = readShopQuery(new URLSearchParams(flatParams));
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
      searchQuery={query.search}
    >
      <Breadcrumb items={browsingCategories || category
        ? [{ label: shopLabel, href: "/shop" }, { label: currentLabel }]
        : [{ label: currentLabel }]} />
      <h1 className="sr-only">{currentLabel}</h1>
      {browsingCategories && (
        <div className="md:hidden">
          <Suspense fallback={<CategoryTiles hideHeading categories={categoryRows} />}>
            <ShopCategories categories={categoryRows} />
          </Suspense>
        </div>
      )}
      <div className={browsingCategories ? "hidden md:block" : undefined}>
        <CatalogueBrowser catalogue={catalogue} categories={categoryRows.map(({ slug, name }) => ({ slug, name }))} />
      </div>
    </StorefrontShell>
  );
}

async function ShopCategories({ categories }: {
  categories: Awaited<ReturnType<typeof listPublicCategories>>;
}) {
  const images = await listCategoryFallbackImages(categories).catch((error: unknown) => {
    unstable_rethrow(error);
    return {};
  });
  return <CategoryTiles hideHeading categories={categories} images={images} />;
}
