"use client";

import { Suspense, use, useOptimistic, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { EmptyState } from "@/components/shared/empty-state";
import { ProductCard } from "./product-card";
import { ShopFilterControls, type ShopFilterCategory } from "./shop-filter-controls";
import { ShopFilterSheet } from "./shop-filter-sheet";
import { ShopSkeleton } from "./shop-skeleton";
import type { listPublicCatalogue } from "../service";
import { applyShopFilters, countShopFilters, readShopFilters, shopHref, type ShopFilters } from "../shop-filters";

type Catalogue = ReturnType<typeof listPublicCatalogue>;

export function CatalogueBrowser({ catalogue, categories }: { catalogue: Catalogue; categories: ShopFilterCategory[] }) {
  const { shopFilters: copy } = getDictionary(useLocale());
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const applied = readShopFilters(searchParams);
  const [filters, setFilters] = useOptimistic(applied);
  const count = countShopFilters(filters);
  const query = searchParams.toString();

  function apply(next: ShopFilters, options?: { replace: boolean }) {
    const href = applyShopFilters(query, next);
    if (!pending && href === applyShopFilters(query, applied)) return;
    startTransition(() => {
      setFilters(next);
      if (options?.replace) router.replace(href);
      else router.push(href, { scroll: Boolean(options) });
    });
  }

  function openPage(number: number) {
    const next = new URLSearchParams(query);
    next.set("page", String(number));
    router.push(shopHref(next.toString()));
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside aria-label={copy.title} className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] w-full min-w-0 flex-col rounded-lg border border-border bg-card lg:flex">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-1">
          <h2 className="text-base font-semibold">{count ? copy.active.replace("{count}", String(count)) : copy.title}</h2>
          <button type="button" disabled={!count} onClick={() => apply({})}
            className="min-h-11 shrink-0 rounded-md px-2 text-sm font-medium text-primary hover:bg-muted disabled:text-muted-foreground">
            {copy.clear}
          </button>
        </header>
        <div role="region" aria-label={copy.filterGroups} tabIndex={0}
          className="scrollbar-hidden min-h-0 overflow-y-auto overscroll-contain px-2 focus-visible:-outline-offset-2">
          <ShopFilterControls filters={filters} categories={categories} onChange={apply} />
        </div>
      </aside>

      <section id="catalogue" aria-busy={pending} className="min-w-0 space-y-3 lg:space-y-4">
        <div className="flex min-h-11 items-center justify-between gap-3 lg:min-h-8">
          <Suspense fallback={<Shimmer className="h-4 w-24 rounded" />}>
            <ProductCount catalogue={catalogue} />
          </Suspense>
          <ShopFilterSheet applied={applied} categories={categories} onApply={(next, replace) => apply(next, { replace })} />
        </div>
        <Suspense fallback={<ShopSkeleton />}>
          <ProductResults catalogue={catalogue} onPage={openPage} onClear={count ? () => apply({}) : undefined} />
        </Suspense>
      </section>
    </div>
  );
}

function ProductCount({ catalogue }: { catalogue: Catalogue }) {
  const locale = useLocale();
  const { catalogue: copy } = getDictionary(locale);
  const { total } = use(catalogue);
  return (
    <p className="text-xs text-muted-foreground" aria-live="polite">
      {(total === 1 ? copy.productCountOne : copy.productCountMany)
        .replace("{count}", total.toLocaleString(locale === "te" ? "te-IN" : "en-IN"))}
    </p>
  );
}

function ProductResults({ catalogue, onPage, onClear }: { catalogue: Catalogue; onPage: (page: number) => void; onClear?: () => void }) {
  const { shopFilters: copy } = getDictionary(useLocale());
  const { items, page, totalPages } = use(catalogue);
  return <>
    {items.length === 0 ? (
      <EmptyState title={copy.emptyResults} description={copy.empty}
        action={onClear && <Button type="button" variant="outline" onClick={onClear}>{copy.clearFilters}</Button>} />
    ) : (
      <div className="shop-product-grid">
        {items.map((product, index) => <ProductCard key={product.id} product={product} eagerImage={index === 0} />)}
      </div>
    )}

    {totalPages > 1 && (
      <div className="flex items-center justify-center gap-3 pt-4">
        <Button type="button" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <span className="text-xs text-muted-foreground">Page {page} of {totalPages}</span>
        <Button type="button" variant="outline" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    )}
  </>;
}
