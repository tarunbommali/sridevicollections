import { catalogueQuerySchema, type CatalogueQuery } from "./schemas";

const filterKeys = ["sort", "minPrice", "maxPrice", "category", "inStock", "onSale", "bestDeal", "featured"] as const;
export type ShopFilters = Partial<Record<(typeof filterKeys)[number], string>>;

export const shopPriceRanges: ReadonlyArray<{ id: "any" | "under100" | "from100" | "from250" | "from500"; minPrice?: string; maxPrice?: string }> = [
  { id: "any" }, { id: "under100", maxPrice: "99" }, { id: "from100", minPrice: "100", maxPrice: "249" },
  { id: "from250", minPrice: "250", maxPrice: "499" }, { id: "from500", minPrice: "500" },
];

export function readShopQuery(params: Pick<URLSearchParams, "get">): CatalogueQuery {
  const valid = Object.fromEntries(Object.entries(catalogueQuerySchema.shape).flatMap(([key, schema]) => {
    const value = params.get(key);
    return value?.trim() && schema.safeParse(value).success ? [[key, value]] : [];
  }));
  const query = catalogueQuerySchema.parse(valid);
  if (query.minPrice !== undefined && query.maxPrice !== undefined && query.minPrice > query.maxPrice) {
    delete query.minPrice;
    delete query.maxPrice;
  }
  return query;
}

export function readShopFilters(params: Pick<URLSearchParams, "get">): ShopFilters {
  const query = readShopQuery(params);
  return {
    sort: query.sort === "featured" ? undefined : query.sort,
    category: query.category?.toLowerCase() || undefined,
    minPrice: query.minPrice?.toString(), maxPrice: query.maxPrice?.toString(),
    inStock: query.inStock ? "true" : undefined,
    onSale: query.onSale ? "true" : undefined,
    featured: query.featured ? "true" : undefined,
    bestDeal: query.bestDeal ? "true" : undefined,
  };
}

export const shopFilterGroups = ["sort", "category", "price", "availability", "discount"] as const;
export type ShopFilterGroup = (typeof shopFilterGroups)[number];

export function selectedShopFilterGroups(filters: ShopFilters) {
  return {
    sort: Boolean((filters.sort && filters.sort !== "featured") || filters.featured),
    category: Boolean(filters.category),
    price: Boolean(filters.minPrice || filters.maxPrice),
    availability: Boolean(filters.inStock),
    discount: Boolean(filters.onSale || filters.bestDeal),
  };
}

export function countShopFilters(filters: ShopFilters) {
  return Object.values(selectedShopFilterGroups(filters)).filter(Boolean).length;
}

export function applyShopFilters(query: string, filters: ShopFilters) {
  const next = new URLSearchParams(query);
  for (const key of filterKeys) {
    const value = filters[key];
    if (value && !(key === "sort" && value === "featured")) next.set(key, value);
    else next.delete(key);
  }
  next.delete("page");
  return shopHref(next.toString());
}

export function shopHref(query: string) {
  return query ? `/shop?${query}` : "/shop";
}
