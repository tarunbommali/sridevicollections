import Link from "next/link";
import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { BrowseShopLabel, CategoryTiles } from "@/features/storefront/components/mobile-shopping";
import { HeroHeadline } from "@/features/storefront/components/hero-headline";
import { StoreLocationStrip } from "@/features/storefront/components/store-location-strip";
import { LocalizedText } from "@/components/shared/localized-text";
import {
  getPublicStoreInfo,
  listPublicCatalogue,
  listPublicCategories,
} from "@/features/storefront/service";

export const instant = false;

export default async function StorefrontHomePage() {
  const categoriesPromise = listPublicCategories();
  const [categories, store] = await Promise.all([
    categoriesPromise,
    getPublicStoreInfo(),
  ]);

  const categoryImages: Record<string, string> = {};
  const fallbackCategories = new Set<string>();
  for (const category of categories) {
    const image = category.image_url;
    if (image) categoryImages[category.slug] = image;
    else fallbackCategories.add(category.slug);
  }
  if (fallbackCategories.size) {
    const catalogue = await listPublicCatalogue({ limit: 50 }, categoriesPromise).catch(() => null);
    for (const item of catalogue?.items ?? []) {
      const imageUrl = item.primaryImageUrl ?? item.secondaryImageUrl;
      if (imageUrl && fallbackCategories.delete(item.categorySlug)) {
        categoryImages[item.categorySlug] = imageUrl;
      }
    }
  }

  return (
    <StorefrontShell
      location={store?.address}
      whatsappNumber={store?.whatsapp_number}
      contactNumber={store?.contact_number}
      openingHours={store?.opening_hours}
      topStrip={
        <StoreLocationStrip
          storeName={store?.store_name}
          address={store?.address}
          pickupEnabled={store?.pickup_enabled ?? true}
          whatsappNumber={store?.whatsapp_number}
          openingHours={store?.opening_hours}
        />
      }
    >
      <div className="space-y-6 md:space-y-16">
        <section aria-labelledby="home-hero-title" className="grid items-center bg-secondary px-4 py-4 text-muted-foreground max-md:rounded-[10px] md:border md:border-border md:px-8 md:py-6 lg:min-h-96">
          <div className="mx-auto grid w-full max-w-[1050px] grid-cols-[minmax(0,11fr)_minmax(0,9fr)] items-center gap-2 md:grid-cols-[minmax(0,18rem)_minmax(0,max-content)] md:justify-center md:gap-10 lg:grid-cols-[minmax(0,24rem)_minmax(0,max-content)] xl:grid-cols-[minmax(0,27rem)_minmax(0,max-content)] xl:gap-14">
            <div className="min-w-0 md:col-start-2 md:row-start-1">
              <HeroHeadline />
              <p className="mt-2 text-[14px] leading-[1.5] md:hidden">
                <LocalizedText section="store" field="mobileHeroSubtitle" />
              </p>
              <p className="type-body-l mt-3 hidden md:block lg:mt-5">
                <LocalizedText section="store" field="heroSubtitle" />
              </p>
              <Link
                href="/shop"
                className="mt-3 inline-flex min-h-11 items-center justify-center bg-primary px-3 py-2.5 text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-secondary max-md:rounded-md md:mt-4 md:px-6 md:text-sm md:font-medium lg:mt-6"
              >
                <BrowseShopLabel />
              </Link>
            </div>
            <picture className="min-w-0 md:col-start-1 md:row-start-1">
              <source media="(max-width: 767px)" srcSet="/home-hero-mobile.webp" width={480} height={358} />
              <img
                src="/home-hero-illustration.png"
                alt=""
                width={1774}
                height={887}
                fetchPriority="high"
                className="mx-auto h-auto w-full max-w-full md:aspect-[4/3] md:object-cover md:object-left"
              />
            </picture>
          </div>
        </section>

        <CategoryTiles categories={categories} images={categoryImages} />
      </div>
    </StorefrontShell>
  );
}
