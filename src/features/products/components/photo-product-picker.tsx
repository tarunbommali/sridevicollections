"use client";

import Image from "next/image";
import { ImageIcon, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { requestImageData } from "@/features/images/product-image-upload";
import { cloudinaryScaledImage } from "@/lib/cloudinary/delivery";
import { cn } from "@/lib/utils";

export type PhotoProduct = {
  id: string;
  sku: string;
  name: string;
  category_id: string | null;
  status: string;
  cover_images?: { secure_url: string }[];
  gallery_images?: { id: string }[];
};

export function PhotoProductPicker({ selectedCount, suggestedTerms, suggestedCategoryId, categories, pendingFor, onAssign, filterOnly = false,
  attachmentCount, excludedProductId, disabled = false, allowAlreadyLinked = false, actionLabel }: {
  selectedCount: number;
  suggestedTerms: string[];
  suggestedCategoryId?: string;
  categories: ReadonlyMap<string, string>;
  pendingFor: (sku: string) => number;
  onAssign: (product: PhotoProduct) => void;
  filterOnly?: boolean;
  attachmentCount?: (product: PhotoProduct) => number;
  excludedProductId?: string;
  disabled?: boolean;
  allowAlreadyLinked?: boolean;
  actionLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState("");
  const [result, setResult] = useState<{ key: string; products: PhotoProduct[]; error?: string }>();
  const text = query.trim();
  const key = JSON.stringify(text
    ? [{ search: text }]
    : [...suggestedTerms.map((search) => ({ search })), ...(suggestedCategoryId ? [{ categoryId: suggestedCategoryId }] : [])]);

  useEffect(() => {
    if (!selectedCount && !filterOnly) return;
    const controller = new AbortController();
    const criteria: { search?: string; categoryId?: string }[] = JSON.parse(key);
    const searches = criteria.length ? criteria : [{}];
    const timer = window.setTimeout(async () => {
      try {
        const pages = await Promise.all(searches.map(async ({ search, categoryId }) => {
          const params = new URLSearchParams({ page: "1", pageSize: "12", galleryCounts: "1" });
          if (search) params.set("search", search);
          if (categoryId) params.set("categoryId", categoryId);
          const { products } = await requestImageData<{ products: PhotoProduct[] }>(
            `/api/v1/admin/products?${params}`, "Could not search products.", { signal: controller.signal },
          );
          return products.filter(({ status, id }) => id !== excludedProductId && (filterOnly || status !== "archived"));
        }));
        if (!controller.signal.aborted) {
          setResult({ key, products: [...new Map(pages.flat().map((product) => [product.id, product])).values()].slice(0, 8) });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ key, products: [], error: "Could not search products. Change your search to try again." });
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [excludedProductId, filterOnly, key, selectedCount]);

  const current = result?.key === key ? result : undefined;
  const product = current?.products.find(({ id }) => id === choice);
  const needed = product ? attachmentCount?.(product) ?? selectedCount : 0;
  const canAssign = product && !disabled && (filterOnly || ((needed > 0 || allowAlreadyLinked) &&
    (product.gallery_images?.length ?? 0) + pendingFor(product.sku) + needed <= 4));
  return (
    <div className="space-y-4">
      <label className="relative block">
        <span className="sr-only">Search products by name or SKU</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
        <input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setChoice(""); }}
          placeholder="Search name or SKU" className="min-h-10 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm" />
      </label>
      {current?.error && <p role="alert" className="text-sm text-destructive">{current.error}</p>}
      {!current && <p role="status" className="text-sm text-muted-foreground">Finding products…</p>}
      {current && !current.error && current.products.length === 0 &&
        <p className="text-sm text-muted-foreground">No matches. Try a product name or SKU.</p>}
      {!text && current?.products.length ? <p className="text-xs text-muted-foreground">Suggested from filenames and folders</p> : null}
      <fieldset className="space-y-2">
        <legend className="sr-only">Destination product</legend>
        {current?.products.map((item) => {
          const cover = item.cover_images?.[0]?.secure_url;
          const existing = item.gallery_images?.length ?? 0;
          const remaining = Math.max(0, 4 - existing - pendingFor(item.sku));
          const additional = attachmentCount?.(item) ?? selectedCount;
          return (
            <label key={item.id} className={cn("flex cursor-pointer items-center gap-2 rounded-md border border-border p-2 text-sm", choice === item.id && "border-primary bg-accent/30")}>
              <input type="radio" name="photo-destination-product" checked={choice === item.id}
                disabled={disabled || (!filterOnly && ((!additional && !allowAlreadyLinked) || additional > remaining))}
                onChange={() => setChoice(item.id)} />
              <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded border bg-muted/40">
                {cover ? <Image src={cloudinaryScaledImage(cover, 96)} alt="" width={40} height={40} unoptimized className="size-10 object-contain" /> : <ImageIcon className="size-4 text-muted-foreground" aria-hidden="true" />}
              </span>
              <span className="min-w-0">
                <span className="block break-words font-medium">{item.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {item.sku}{item.category_id && categories.get(item.category_id) ? ` · ${categories.get(item.category_id)}` : ""}
                </span>
                <span className="block text-xs text-muted-foreground">{existing}/4 saved · {remaining} slots available</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <Button type="button" disabled={!canAssign} onClick={() => product && onAssign(product)} className="w-full rounded-md normal-case tracking-normal">
        {actionLabel ?? (filterOnly ? "Filter by this product" : `Assign ${selectedCount} selected ${selectedCount === 1 ? "photo" : "photos"}`)}
      </Button>
    </div>
  );
}
