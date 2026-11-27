import Link from "next/link";
import { ArrowRight, Flower2, Gem, Gift, Package, ShoppingBag, Sparkles } from "lucide-react";
import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { BrowseShopLabel, MobileCategoryTiles } from "@/features/storefront/components/mobile-shopping";
import { HeroHeadline } from "@/features/storefront/components/hero-headline";
import { LocalizedCategoryName, LocalizedText } from "@/components/shared/localized-text";
import {
  getPublicStoreInfo,
  listPublicCatalogue,
  listPublicCategories,
} from "@/features/storefront/service";

export const instant = false;

function getCollectionIcon(slug: string, name: string) {
  const key = `${slug} ${name}`.toLowerCase();
  if (key.includes("jewel") || key.includes("bangle") || key.includes("ring")) return Gem;
  if (key.includes("hair") || key.includes("beauty") || key.includes("cosmetic")) return Sparkles;
  if (key.includes("bag") || key.includes("purse") || key.includes("tote")) return ShoppingBag;
  if (key.includes("gift")) return Gift;
  if (key.includes("decor") || key.includes("flower") || key.includes("home")) return Flower2;
  return Package;
}

export default async function StorefrontHomePage() {
  const categoriesPromise = listPublicCategories();
  const [categories, store] = await Promise.all([
    categoriesPromise,
    getPublicStoreInfo(),
  ]);

  const categoryImages: Record<string, string> = {};
  const fallbackCategories = new Set(categories.slice(12).filter((category) => !category.image_url).map((category) => category.slug));
  if (fallbackCategories.size) {
    const { items } = await listPublicCatalogue({ limit: 50 }, categoriesPromise);
    for (const item of items) {
      const imageUrl = item.primaryImageUrl ?? item.secondaryImageUrl;
      if (imageUrl && fallbackCategories.has(item.categorySlug) && !categoryImages[item.categorySlug]) {
        categoryImages[item.categorySlug] = imageUrl;
      }
    }
  }
  categories.slice(0, 12).forEach((cat, idx) => {
    categoryImages[cat.slug] = cat.image_url || `/collection${idx + 1}_thumbnail.png`;
  });

  return (
    <StorefrontShell
      location={store?.address}
      whatsappNumber={store?.whatsapp_number}
      contactNumber={store?.contact_number}
      openingHours={store?.opening_hours}
    >
      <div className="space-y-6 md:space-y-16">
        <section aria-labelledby="home-hero-title" className="grid items-center bg-[#FBF6EF] px-4 py-4 text-[#99164D] max-md:rounded-[10px] md:border md:border-border md:px-8 md:py-6 lg:min-h-96">
          <div className="mx-auto grid w-full max-w-[1050px] grid-cols-[minmax(0,11fr)_minmax(0,9fr)] items-center gap-2 md:grid-cols-[minmax(0,18rem)_minmax(0,max-content)] md:justify-center md:gap-10 lg:grid-cols-[minmax(0,24rem)_minmax(0,max-content)] xl:grid-cols-[minmax(0,27rem)_minmax(0,max-content)] xl:gap-14">
            <div className="min-w-0 md:col-start-2 md:row-start-1">
              <HeroHeadline />
              <p className="mt-2 text-[13px] leading-snug sm:text-sm md:hidden">
                <LocalizedText section="store" field="mobileHeroSubtitle" />
              </p>
              <p className="type-body-l mt-3 hidden md:block lg:mt-5">
                <LocalizedText section="store" field="heroSubtitle" />
              </p>
              <Link
                href="/shop"
                className="mt-3 inline-flex min-h-11 items-center justify-center bg-[#99164D] px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-secondary-foreground focus-visible:ring-2 focus-visible:ring-[#99164D] focus-visible:ring-offset-2 max-md:rounded-md md:mt-4 md:px-6 lg:mt-6"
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

        <MobileCategoryTiles categories={categories} images={categoryImages} />

        {/* All Collections grid on desktop with image backgrounds and subtle hover motion */}
        {categories.length > 0 ? (
          <section id="categories" className="hidden space-y-6 md:block">
            <h2 className="type-h2 font-medium tracking-tight text-foreground">
              <LocalizedText section="store" field="collections" />
            </h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {categories.map((cat, idx) => {
                const image = cat.image_url || categoryImages[cat.slug] || (idx < 12 ? `/collection${idx + 1}_thumbnail.png` : undefined);
                const Icon = getCollectionIcon(cat.slug, cat.name);
                const isDistantProduct =
                  cat.slug === "bags-purses" || cat.slug === "home-decor" || idx === 2 || idx === 4;
                return (
                  <Link
                    key={cat.id}
                    href={`/shop?category=${cat.slug}`}
                    className={`group relative flex min-h-[200px] flex-col justify-between overflow-hidden rounded-xl border border-[#8C2D52]/12 p-6 shadow-[0_8px_24px_rgba(140,45,82,0.05)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#8C2D52] hover:shadow-[0_12px_28px_rgba(140,45,82,0.1)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                      image
                        ? "bg-[#FDF8F9] text-[#1F1F1F]"
                        : "bg-gradient-to-br from-[#FBF6EF] via-card to-accent/40 text-[#1F1F1F]"
                    }`}
                  >
                    {image ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image}
                          alt=""
                          loading="lazy"
                          className={`absolute inset-0 h-full w-full object-cover transition-transform duration-400 ease-out motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
                            isDistantProduct
                              ? "scale-[1.08] object-[75%_65%] group-hover:scale-[1.13]"
                              : "object-center group-hover:scale-105"
                          }`}
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(253,248,249,0.92)_0%,rgba(253,248,249,0.4)_55%,rgba(253,248,249,0)_100%)]"
                        />
                      </>
                    ) : (
                      <Icon
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-4 -bottom-4 size-28 text-[#8C2D52]/[0.07] transition-transform duration-500 ease-out group-hover:scale-110 group-hover:rotate-6 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0"
                      />
                    )}

                    <div className="relative z-10 flex items-center justify-between">
                      <span className="inline-flex items-center rounded-full bg-white/75 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#8C2D52] backdrop-blur-xs">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                    </div>

                    <div className="relative z-10 max-w-[70%] space-y-1">
                      <span className="block text-lg font-medium tracking-tight text-[#1F1F1F] transition-colors duration-200 group-hover:text-[#8C2D52]">
                        <LocalizedCategoryName slug={cat.slug} fallback={cat.name} />
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5A60]">
                        <LocalizedText section="store" field="exploreCollection" />
                        <ArrowRight
                          className="size-3.5 transition-transform duration-300 ease-out group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>
    </StorefrontShell>
  );
}
