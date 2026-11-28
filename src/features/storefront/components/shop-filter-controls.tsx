"use client";

import { useId, useState } from "react";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { catalogueSortSchema } from "../schemas";
import { shopFilterGroups, shopPriceRanges, type ShopFilterGroup, type ShopFilters } from "../shop-filters";

export type ShopFilterCategory = { slug: string; name: string };

type FilterControlsProps = {
  filters: ShopFilters;
  categories: ShopFilterCategory[];
  onChange: (filters: ShopFilters) => void;
};

export function ShopFilterControls(props: FilterControlsProps) {
  return <div className="divide-y divide-border">
    {shopFilterGroups.filter((group) => group !== "category" || props.categories.length > 0).map((group) => (
      <ShopFilterOptions key={group} group={group} {...props} />
    ))}
  </div>;
}

export function ShopFilterOptions({ group, filters, categories, onChange, inSheet = false }: FilterControlsProps & {
  group: ShopFilterGroup;
  inSheet?: boolean;
}) {
  const { shopFilters: copy, shopping } = getDictionary(useLocale());
  const id = useId();
  const [showCategories, setShowCategories] = useState(false);
  const names: Record<string, string> = shopping.categoryNames;
  const control = `flex cursor-pointer items-center gap-2 rounded-md px-2 text-sm wrap-anywhere hover:text-primary has-checked:text-primary ${inSheet ? "min-h-11" : "min-h-9"}`;
  const input = "size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

  const radio = (group: string, value: string, label: string, checked: boolean, select: () => void) => (
    <label key={value} className={control}>
      <input type="radio" name={`${id}-${group}`} value={value} checked={checked} onChange={select} className={input} />
      <span className="min-w-0">{label}</span>
    </label>
  );

  const legend = group === "sort" ? copy.sortBy : copy.sections[group];
  let options;
  switch (group) {
    case "sort":
      options = catalogueSortSchema.options.map((value) => radio("sort", value, copy.sortOptions[value],
        (filters.sort ?? "featured") === value, () => onChange({ ...filters, sort: value === "featured" ? undefined : value })));
      break;
    case "category": {
      const shownCategories = inSheet || showCategories ? categories : categories.filter((category, index) =>
        index < 6 || category.slug === filters.category);
      options = <>
        {radio("category", "", copy.allCategories, !filters.category, () => onChange({ ...filters, category: undefined }))}
        {shownCategories.map(({ slug, name }) => radio("category", slug, Object.hasOwn(names, slug) ? names[slug] : name,
          filters.category === slug, () => onChange({ ...filters, category: slug })))}
        {!inSheet && categories.length > 6 && (
          <button type="button" aria-expanded={showCategories} className="min-h-9 rounded-md px-2 text-sm font-medium text-primary hover:underline"
            onClick={() => setShowCategories(!showCategories)}>{showCategories ? copy.showLess : copy.showMore}</button>
        )}
      </>;
      break;
    }
    case "price": {
      const price = shopPriceRanges.find((range) => range.minPrice === filters.minPrice && range.maxPrice === filters.maxPrice);
      const selectedPrice = price ? copy.priceRanges[price.id] : copy.currentPrice.replace("{min}", filters.minPrice ?? "0")
        .replace("{max}", filters.maxPrice ?? copy.noPriceLimit);
      options = <>
        {inSheet && <div className="mx-2 mb-2 rounded-lg bg-background px-3 py-2 text-sm wrap-anywhere">
          <p className="text-muted-foreground">{copy.selectedPrice}</p>
          <p className="font-semibold text-primary">{selectedPrice}</p>
        </div>}
        {shopPriceRanges.map((range) => radio("price", range.id, copy.priceRanges[range.id], price?.id === range.id,
          () => onChange({ ...filters, minPrice: range.minPrice, maxPrice: range.maxPrice })))}
        {!price && radio("price", "current", selectedPrice, true, () => {})}
      </>;
      break;
    }
    case "availability":
      options = (
        <label className={control}>
          <input type="checkbox" checked={Boolean(filters.inStock)} className={input}
            onChange={(event) => onChange({ ...filters, inStock: event.target.checked ? "true" : undefined })} />
          <span>{copy.inStock}</span>
        </label>
      );
      break;
    case "discount":
      options = (
        <label className={control}>
          <input type="checkbox" checked={Boolean(filters.onSale)} className={input}
            onChange={(event) => onChange({ ...filters, onSale: event.target.checked ? "true" : undefined })} />
          <span>{copy.onSale}</span>
        </label>
      );
      break;
  }

  return <div className={inSheet ? "py-2" : "py-3"}>
    <fieldset className="min-w-0">
      <legend className={inSheet && group === "price" ? "sr-only" : "mb-1 px-2 text-sm font-semibold"}>{legend}</legend>
      {options}
    </fieldset>
  </div>;
}
