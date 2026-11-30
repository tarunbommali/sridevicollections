import { Suspense } from "react";
import { HomeHero } from "./home-hero";
import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { CategoryTiles, CategoryTilesWithPhotos } from "@/features/storefront/components/mobile-shopping";
import { StoreLocationStrip } from "@/features/storefront/components/store-location-strip";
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

  const fallbackImages = categories.some((category) => !category.image_url)
    ? listPublicCatalogue({ limit: 50 }, categoriesPromise).then(({ items }) => {
      const images: Record<string, string> = {};
      for (const item of items) {
        const image = item.primaryImageUrl ?? item.secondaryImageUrl;
        if (image && !images[item.categorySlug]) images[item.categorySlug] = image;
      }
      return images;
    }).catch(() => ({}))
    : undefined;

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
        <HomeHero />

        {fallbackImages ? (
          <Suspense fallback={<CategoryTiles categories={categories} />}>
            <CategoryTilesWithPhotos categories={categories} images={fallbackImages} />
          </Suspense>
        ) : <CategoryTiles categories={categories} />}
      </div>
    </StorefrontShell>
  );
}
