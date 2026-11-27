"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid2X2, Home, ImageIcon, Store } from "lucide-react";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { CartIconCount } from "@/features/cart/components/cart-icon-count";

type Category = { id: string; slug: string; name: string; image_url?: string | null };

function categoryHref(slug: string) {
  return `/shop?category=${encodeURIComponent(slug)}`;
}

export function MobileCategoryStrip({ categories, selected }: { categories: Category[]; selected?: string }) {
  const { shopping } = getDictionary(useLocale());
  return (
    <nav aria-label={shopping.categories} className="flex gap-1 overflow-x-auto overscroll-x-contain border-t border-border px-3 [scrollbar-width:none] md:hidden">
      {[{ id: "all", name: shopping.all, slug: "" }, ...categories].map(({ id, name, slug }) => {
        const active = (selected ?? "") === slug;
        return (
          <Link key={id} href={slug ? categoryHref(slug) : "/shop"} aria-current={active ? "true" : undefined}
            className={`flex min-h-11 shrink-0 items-center border-b-2 px-2 text-sm ${active ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground"}`}>
            {shopping.categoryNames[slug as keyof typeof shopping.categoryNames] ?? name}
          </Link>
        );
      })}
    </nav>
  );
}

export function BrowseShopLabel() {
  const { shopping } = getDictionary(useLocale());
  return <><span className="md:hidden">{shopping.browse}</span><span className="hidden md:inline">Browse Shop</span></>;
}

export function MobileCategoryTiles({ categories, images }: { categories: Category[]; images?: Record<string, string> }) {
  const { shopping } = getDictionary(useLocale());
  if (!categories.length) return null;
  return (
    <section className="space-y-3 md:hidden">
      <h2 className="text-lg font-semibold">{shopping.categories}</h2>
      <div className="grid grid-cols-3 gap-2.5">
        {categories.map(({ id, slug, name, image_url }) => {
          const image = image_url || images?.[slug];
          return (
            <Link key={id} href={categoryHref(slug)} className="grid min-h-11 min-w-0 content-start gap-1.5 text-center text-xs font-medium [overflow-wrap:anywhere]">
              <span className="grid aspect-square w-full place-items-center overflow-hidden rounded-2xl bg-muted text-primary">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" loading="lazy" className="size-full object-cover" />
                ) : <ImageIcon className="size-5" aria-hidden="true" />}
              </span>
              {shopping.categoryNames[slug as keyof typeof shopping.categoryNames] ?? name}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function MobileShoppingNav({ browsingCategories }: { browsingCategories: boolean }) {
  const pathname = usePathname();
  const { nav, shopping } = getDictionary(useLocale());
  const items = [
    { label: nav.home, href: "/", icon: Home, active: pathname === "/" },
    { label: shopping.shop, href: "/shop", icon: Store, active: pathname === "/shop" && !browsingCategories },
    { label: nav.categories, href: "/shop?view=categories", icon: Grid2X2, active: pathname === "/shop" && browsingCategories },
    { label: nav.cart, href: "/cart", icon: CartIconCount, active: pathname === "/cart" || pathname === "/checkout" },
  ];
  return (
    <nav aria-label="Customer mobile navigation" className="fixed inset-x-0 bottom-0 z-20 grid h-[var(--mobile-nav-height)] grid-cols-4 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      {items.map(({ label, href, icon: Icon, active }) => (
        <Link key={href} href={href} aria-current={active ? "page" : undefined}
          className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-center text-xs leading-tight ${active ? "bg-accent font-bold text-primary" : "font-medium text-muted-foreground"}`}>
          <span className="relative"><Icon className="size-4" aria-hidden="true" /></span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
