"use client";

import { useSearchParams } from "next/navigation";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { Shimmer } from "@/components/ui/shimmer";
import { ShopSkeleton } from "@/features/storefront/components/shop-skeleton";

function CategoriesSkeleton() {
  return (
    <div role="status" className="md:hidden">
      <span className="sr-only">Loading categories</span>
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 12 }, (_, index) => (
          <div key={index} className="grid content-start gap-1.5">
            <Shimmer className="aspect-square w-full rounded-2xl" />
            <Shimmer className="mx-auto h-3.5 w-4/5 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShopLoadingBody() {
  const searchParams = useSearchParams();
  const { nav, shopping } = getDictionary(useLocale());
  const browsingCategories = searchParams.get("view") === "categories";

  return (
    <>
      <Breadcrumb
        items={
          browsingCategories
            ? [{ label: shopping.shop, href: "/shop" }, { label: nav.categories }]
            : [{ label: shopping.shop }]
        }
      />
      <h1 className="sr-only">{browsingCategories ? nav.categories : shopping.shop}</h1>
      {browsingCategories && <CategoriesSkeleton />}
      <div className={browsingCategories ? "hidden md:block" : undefined}>
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
          <aside aria-hidden="true" className="hidden space-y-4 rounded-lg border border-border bg-card p-3 lg:block">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <Shimmer className="h-5 w-16 rounded" />
              <Shimmer className="h-4 w-12 rounded" />
            </div>
            {[1, 2, 3, 4].map((group) => (
              <div key={group} className="space-y-2 border-b border-border pb-3 last:border-b-0 last:pb-0">
                <Shimmer className="h-4 w-24 rounded" />
                <Shimmer className="h-3.5 w-4/5 rounded" />
                <Shimmer className="h-3.5 w-3/5 rounded" />
              </div>
            ))}
          </aside>
          <div className="min-w-0 space-y-3 lg:space-y-4">
            <div className="flex min-h-11 items-center justify-between lg:min-h-8">
              <Shimmer className="h-4 w-24 rounded" />
              <Shimmer className="h-11 w-24 rounded-lg lg:hidden" />
            </div>
            <ShopSkeleton />
          </div>
        </div>
      </div>
    </>
  );
}
