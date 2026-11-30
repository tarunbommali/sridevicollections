import Link from "next/link";
import { HeroHeadline } from "@/features/storefront/components/hero-headline";
import { LocalizedText } from "@/components/shared/localized-text";
import { BrowseShopLabel } from "@/features/storefront/components/mobile-shopping";

export function HomeHero() {
  return (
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
            src="/home-hero-desktop-448.webp"
            srcSet="/home-hero-desktop-448.webp 448w, /home-hero-desktop-896.webp 896w, /home-hero-desktop-1320.webp 1320w"
            sizes="(min-width: 1280px) 432px, (min-width: 1024px) 384px, 288px"
            alt=""
            width={448}
            height={336}
            fetchPriority="high"
            className="mx-auto h-auto w-full max-w-full md:aspect-[4/3] md:object-cover md:object-left"
          />
        </picture>
      </div>
    </section>
  );
}
