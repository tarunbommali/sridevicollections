"use client";

import Link from "next/link";
import { CatalogueImage } from "./catalogue-image";
import { usePathname, useSearchParams } from "next/navigation";
import { use } from "react";
import { Grid2X2, Home, ImageIcon, Store } from "lucide-react";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { CartIconCount } from "@/features/cart/components/cart-icon-count";
import { categoryHref } from "@/features/storefront/paths";

type Category = { id: string; slug: string; name: string; image_url?: string | null };

export function BrowseShopLabel() {
  const { store } = getDictionary(useLocale());
  return <><span className="md:hidden">{store.mobileHeroCta}</span><span className="hidden md:inline">Browse Shop</span></>;
}

function CategoryTile({ slug, name, image }: { slug: string; name: string; image?: string }) {
  return (
    <Link
      href={categoryHref(slug)}
      className="grid min-w-0 cursor-pointer content-start gap-1.5 rounded-2xl text-center text-[14px] leading-5 font-medium transition-colors hover:text-primary focus-visible:text-primary motion-reduce:transition-none md:gap-2 md:text-[16px] md:leading-6"
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-2xl bg-muted">
        <ImageIcon className="absolute inset-0 m-auto size-5 text-muted-foreground" aria-hidden="true" />
        {image && <CatalogueImage key={image} src={image} alt="" loading="lazy"
          sizes="(min-width: 1280px) 190px, (min-width: 768px) 25vw, 33vw"
          className="absolute inset-0 size-full bg-muted object-cover object-center" />}
      </span>
      <span className="line-clamp-2 [overflow-wrap:anywhere]">{name}</span>
    </Link>
  );
}

export function CategoryTiles({ categories, images, hideHeading = false }: { categories: Category[]; images?: Record<string, string>; hideHeading?: boolean }) {
  const { shopping } = getDictionary(useLocale());
  if (!categories.length) return null;
  return (
    <section id="categories" aria-labelledby="categories-heading" className={hideHeading ? undefined : "space-y-3 md:space-y-4"}>
      <h2 id="categories-heading" className={hideHeading ? "sr-only" : "text-[20px] leading-7 font-semibold md:text-[24px] md:leading-8"}>{shopping.categories}</h2>
      <div className="grid grid-cols-3 gap-3 md:grid-cols-4 md:gap-4 lg:gap-5 xl:grid-cols-6">
        {categories.map(({ id, slug, name, image_url }) => (
          <CategoryTile
            key={id}
            slug={slug}
            name={shopping.categoryNames[slug as keyof typeof shopping.categoryNames] ?? name}
            image={image_url || images?.[slug]}
          />
        ))}
      </div>
    </section>
  );
}

export function CategoryTilesWithPhotos({ categories, images }: { categories: Category[]; images: Promise<Record<string, string>> }) {
  return <CategoryTiles categories={categories} images={use(images)} />;
}

export function MobileShoppingNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { nav, shopping } = getDictionary(useLocale());
  const inShop = pathname === "/shop";
  const inCategories = inShop && searchParams.get("view") === "categories";
  const items = [
    { label: nav.home, href: "/", icon: Home, active: pathname === "/" },
    { label: shopping.shop, href: "/shop", icon: Store, active: inShop && !inCategories },
    { label: nav.categories, href: "/shop?view=categories", icon: Grid2X2, active: inShop && inCategories },
    { label: nav.cart, href: "/cart", icon: CartIconCount, active: pathname === "/cart" || pathname === "/checkout" },
  ];
  return (
    <nav aria-label="Customer mobile navigation" className="fixed inset-x-0 bottom-0 z-20 grid h-[var(--mobile-nav-height)] grid-cols-4 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      {items.map(({ label, href, icon: Icon, active }) => (
        <Link key={href} href={href} aria-current={active ? "page" : undefined}
          className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-center text-[12px] leading-tight ${active ? "bg-accent font-bold text-primary" : "font-medium text-muted-foreground"}`}>
          <span className="relative"><Icon className="size-[22px]" aria-hidden="true" /></span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
