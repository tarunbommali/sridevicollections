"use client";

import Link from "next/link";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { categoryHref } from "@/features/storefront/paths";
import type { RecommendationKind } from "../recommendations";
import type { PublicProductCardItem } from "../service";
import { ProductCard } from "./product-card";

export function ProductRecommendations({ kind, items, categorySlug }: {
  kind: RecommendationKind;
  items: PublicProductCardItem[];
  categorySlug: string;
}) {
  const { product } = getDictionary(useLocale());
  if (items.length === 0) return null;

  const title = {
    similar: product.relatedProducts,
    featured: product.featuredProducts,
    discover: product.discoverProducts,
  }[kind];
  const shopHref = {
    similar: categoryHref(categorySlug),
    featured: "/shop?featured=true",
    discover: "/shop",
  }[kind];

  return (
    <section aria-labelledby="product-recommendations" className="min-w-0 space-y-3 border-t border-border pt-5 md:space-y-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="product-recommendations" className="text-lg font-semibold text-foreground md:text-2xl">{title}</h2>
        <Link href={shopHref} className="shrink-0 text-sm font-medium text-primary hover:underline">
          {product.viewMoreProducts}
        </Link>
      </div>
      <ul
        role="list"
        aria-labelledby="product-recommendations"
        tabIndex={items.length > 1 ? 0 : undefined}
        className="grid auto-cols-[46%] grid-flow-col snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain pb-2 focus-visible:outline-2 focus-visible:outline-primary [scrollbar-width:thin] sm:auto-cols-[31%] lg:auto-cols-[min(23%,250px)] lg:gap-4"
      >
        {items.map((item) => (
          <li key={item.id} className="flex min-w-0 snap-start [&>article]:w-full">
            <ProductCard product={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}
