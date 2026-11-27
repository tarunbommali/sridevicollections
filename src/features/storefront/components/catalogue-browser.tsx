"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { ProductCard } from "@/features/storefront/components/product-card";
import type { PublicProductCardItem } from "@/features/storefront/service";

interface CatalogueBrowserProps {
  items: PublicProductCardItem[];
  categories: Array<{ id: string; name: string; slug: string }>;
  total: number;
  page: number;
  totalPages: number;
  basePath?: "/" | "/shop";
  title?: string;
  subtitle?: string;
}

export function CatalogueBrowser({
  items,
  categories,
  total,
  page,
  totalPages,
  basePath = "/shop",
  title,
  subtitle,
}: CatalogueBrowserProps) {
  const locale = useLocale();
  const { shopping, catalogue } = getDictionary(locale);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const activeCategory = searchParams.get("category") ?? "";
  const activeSort = searchParams.get("sort") ?? "featured";
  const inStockOnly = searchParams.get("inStock") === "true";
  const featuredOnly = searchParams.get("featured") === "true";
  const bestDealOnly = searchParams.get("bestDeal") === "true";

  function updateFilters(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    if (!("page" in updates)) {
      next.delete("page");
    }
    const qs = next.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    updateFilters({ search: search.trim() || null });
  }

  function renderCollectionFilters(groupName: string) {
    const options = [
      { slug: "", name: shopping.allCollections },
      ...categories.map(({ slug, name }) => ({
        slug,
        name: shopping.categoryNames[slug as keyof typeof shopping.categoryNames] ?? name,
      })),
    ];

    return (
      <div className="space-y-1.5">
        <p className="type-label font-medium text-foreground">{shopping.collections}</p>
        {options.map(({ slug, name }) => (
          <label key={slug} className="flex cursor-pointer items-center gap-2.5 py-0.5 text-sm text-foreground">
            <input
              type="radio"
              name={groupName}
              checked={activeCategory === slug}
              onChange={() => updateFilters({ category: slug || null })}
              className="size-4 shrink-0 accent-primary"
            />
            <span className="wrap-anywhere">{name}</span>
          </label>
        ))}
      </div>
    );
  }

  return (
    <section id="catalogue" className="space-y-3 lg:space-y-6">
      {title || subtitle ? (
        <div className="shop-layout">
          <div className="hidden lg:block" />
          <div className="space-y-2">
            {title ? (
              <h1 className="type-h1 font-medium tracking-tight text-foreground">
                {title}
              </h1>
            ) : null}
            {subtitle ? (
              <p className="type-body-l text-muted-foreground">
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="shop-layout">
        <div className="grid grid-cols-2 items-start gap-2 lg:hidden">
          <select
              value={activeSort}
              onChange={(e) => updateFilters({ sort: e.target.value })}
              aria-label={shopping.sort}
              className="min-h-11 min-w-0 rounded-md border border-border bg-card px-2 text-xs font-medium text-foreground"
            >
              <option value="featured">{shopping.featured}</option>
              <option value="price_asc">{shopping.priceLow}</option>
              <option value="price_desc">{shopping.priceHigh}</option>
              <option value="newest">{shopping.newest}</option>
            </select>
          <details className="min-w-0">
            <summary className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-border bg-card px-2 text-center text-xs font-medium">{shopping.filters}</summary>
            <div className="space-y-1 rounded-md border border-border bg-card px-2">
            <div className="hidden border-b border-border py-2 sm:block">
              {renderCollectionFilters("tablet-collection-filter")}
            </div>
            <label className="flex min-h-11 items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={bestDealOnly}
                onChange={(e) =>
                  updateFilters({ bestDeal: e.target.checked ? "true" : null })
                }
                className="size-4 accent-primary"
              />
              {shopping.limitedOffer}
            </label>
            <label className="flex min-h-11 items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={featuredOnly}
                onChange={(e) =>
                  updateFilters({ featured: e.target.checked ? "true" : null })
                }
                className="size-4 accent-primary"
              />
              {shopping.bestSellers}
            </label>
            <label className="flex min-h-11 items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) =>
                  updateFilters({ inStock: e.target.checked ? "true" : null })
                }
                className="size-4 accent-primary"
              />
              {catalogue.inStockOnly}
            </label>
            </div>
          </details>
        </div>

        <aside
          aria-label="Shop filters"
          className="hidden space-y-4 self-start lg:block"
        >
          <form onSubmit={handleSearchSubmit} className="space-y-2">
            <label htmlFor="catalogue-search" className="type-label block font-medium text-foreground">{shopping.searchByProduct}</label>
            <input id="catalogue-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)}
              placeholder={shopping.searchShort} className="min-h-10 w-full border border-border bg-card px-3 text-sm outline-none focus:border-primary" />
          </form>
          <hr className="border-border" />

          {renderCollectionFilters("collection-filter")}

          <hr className="border-border" />

          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2.5 py-0.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={bestDealOnly}
                onChange={(e) =>
                  updateFilters({ bestDeal: e.target.checked ? "true" : null })
                }
                className="size-4 accent-primary"
              />
              <span>{shopping.limitedOffer}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 py-0.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={featuredOnly}
                onChange={(e) =>
                  updateFilters({ featured: e.target.checked ? "true" : null })
                }
                className="size-4 accent-primary"
              />
              <span>{shopping.bestSellers}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 py-0.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) =>
                  updateFilters({ inStock: e.target.checked ? "true" : null })
                }
                className="size-4 accent-primary"
              />
              <span>{catalogue.inStockOnly}</span>
            </label>
          </div>

          <hr className="border-border" />

          <div className="space-y-2">
            <label
              htmlFor="shop-sort-sidebar"
              className="type-label block font-medium text-foreground"
            >
              {shopping.sortLabel}
            </label>
            <select
              id="shop-sort-sidebar"
              value={activeSort}
              onChange={(e) => updateFilters({ sort: e.target.value })}
              className="min-h-10 w-full border border-border bg-card px-3 text-sm"
            >
              <option value="featured">{shopping.featured}</option>
              <option value="price_asc">{shopping.priceLow}</option>
              <option value="price_desc">{shopping.priceHigh}</option>
              <option value="newest">{shopping.newest}</option>
            </select>
          </div>
        </aside>

        {/* Product Grid Column */}
        <div className="min-w-0 space-y-3 lg:space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {(total === 1 ? catalogue.productCountOne : catalogue.productCountMany)
                .replace("{count}", total.toLocaleString(locale === "te" ? "te-IN" : "en-IN"))}
            </span>
            {activeCategory || search || inStockOnly || featuredOnly || bestDealOnly ? (
              <button
                type="button"
                onClick={() => router.push(basePath)}
                className="font-medium text-primary hover:underline"
              >
                Clear filters
              </button>
            ) : null}
          </div>

          {items.length === 0 ? (
            <EmptyState
              title={activeCategory && !search ? "No products here yet" : "No products found"}
              description="Try clearing your search or selecting another collection."
              action={
                <Button
                  type="button"
                  className="rounded-none"
                  onClick={() => router.push(basePath)}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="shop-product-grid">
              {items.map((product, index) => (
                <ProductCard key={product.id} product={product} eagerImage={index === 0} />
              ))}
            </div>
          )}

          {totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                className="rounded-none"
                disabled={page <= 1}
                onClick={() => updateFilters({ page: String(page - 1) })}
              >
                Previous
              </Button>
              <span className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                className="rounded-none"
                disabled={page >= totalPages}
                onClick={() => updateFilters({ page: String(page + 1) })}
              >
                Next
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
