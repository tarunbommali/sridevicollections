import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { createPublicClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { getExpiryStatus } from "@/features/inventory/service";
import { computeComboCapacity } from "@/features/combos/service";
import {
  buildDiscountRules,
  computeCompetitorSavings,
  getDisplayDiscount,
  isWithinOfferWindow,
  resolveAutomaticUnitDiscount,
  type ActiveDiscountRule,
} from "@/features/pricing/engine";
import type { CatalogueQuery } from "@/features/storefront/schemas";
import type { Database } from "@/types/database.types";
import te from "@/i18n/dictionaries/te.json";

type PricedVariant = Pick<Database["public"]["Tables"]["product_variants"]["Row"],
  "id" | "sku" | "name" | "attributes" | "stock_quantity" | "original_price" |
  "selling_unit" | "units_per_pack" | "low_stock_threshold" | "expiry_date" | "is_default"
> & { selling_price: number };
type CatalogueVariant = Omit<PricedVariant, "selling_price"> & { product_id: string; selling_price: number | null };
type CatalogueImageRow = Pick<Database["public"]["Tables"]["product_images"]["Row"],
  "product_id" | "secure_url" | "is_primary">;
type SearchCandidate = Pick<Database["public"]["Tables"]["products"]["Row"],
  "id" | "slug" | "name" | "brand" | "sku" | "category_id" | "is_featured" | "type" | "requires_expiry"
> & { product_variants: Array<Pick<PricedVariant, "id" | "stock_quantity" | "expiry_date">> };

export const PUBLIC_CATEGORIES_TAG = "public-categories";
export const PUBLIC_STORE_INFO_TAG = "public-store-info";

function categorySearchText(name: string, slug: string) {
  const translations: Record<string, string> = te.shopping.categoryNames;
  const translation = Object.hasOwn(translations, slug) ? translations[slug] : "";
  return `${name} ${slug} ${slug.replaceAll("-", " ")} ${translation}`.toLowerCase();
}

function matchesSearch(
  product: { name: string; brand: string | null; sku: string },
  categoryName: string,
  search: string,
) {
  return `${product.name} ${product.brand ?? ""} ${product.sku} ${categoryName}`.toLowerCase().includes(search);
}

function getVariantAvailability(
  product: Pick<Database["public"]["Tables"]["products"]["Row"], "requires_expiry" | "type">,
  variant: Pick<PricedVariant, "id" | "expiry_date" | "stock_quantity">,
  comboCapacities: ReadonlyMap<string, number>,
) {
  const isExpired = product.requires_expiry && getExpiryStatus(variant.expiry_date) === "expired";
  const stock = product.type === "combo" ? comboCapacities.get(variant.id) : variant.stock_quantity;
  return { availableStock: isExpired ? 0 : stock ?? 0, isExpired };
}

function projectVariant(
  product: Pick<Database["public"]["Tables"]["products"]["Row"], "id" | "category_id" | "requires_expiry" | "type">,
  variant: PricedVariant,
  campaigns: ActiveDiscountRule[],
  nowMs: number,
  comboCapacities: ReadonlyMap<string, number>,
): PublicVariantProjection {
  const auto = resolveAutomaticUnitDiscount(
    {
      productId: product.id,
      categoryId: product.category_id ?? "",
      baseUnitPrice: variant.selling_price,
    },
    campaigns,
    nowMs,
  );
  const { availableStock, isExpired } = getVariantAvailability(product, variant, comboCapacities);

  return {
    id: variant.id,
    sku: variant.sku,
    name: variant.name,
    attributes: (variant.attributes as Record<string, unknown> | null) ?? {},
    basePrice: variant.selling_price,
    effectivePrice: auto.effectiveUnitPrice,
    discountName: auto.discountName,
    originalPrice: variant.original_price,
    availableStock,
    isAvailable: availableStock > 0 && !isExpired,
    isExpired,
    sellingUnit: variant.selling_unit,
    unitsPerPack: variant.units_per_pack,
    lowStockThreshold: variant.low_stock_threshold,
    expiryDate: variant.expiry_date,
    isDefault: variant.is_default,
  };
}

export interface PublicVariantProjection {
  id: string;
  sku: string;
  name: string;
  attributes: Record<string, unknown>;
  basePrice: number;
  effectivePrice: number;
  discountName: string | null;
  originalPrice: number | null;
  availableStock: number;
  isAvailable: boolean;
  isExpired: boolean;
  sellingUnit: string;
  unitsPerPack: number;
  lowStockThreshold: number;
  expiryDate: string | null;
  isDefault: boolean;
}

export interface PublicProductCardItem {
  id: string;
  sku: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  brand: string | null;
  type: "standard" | "combo";
  isFeatured: boolean;
  isBestDeal: boolean;
  isClearance: boolean;
  primaryImageUrl: string | null;
  secondaryImageUrl?: string | null;
  defaultVariant: PublicVariantProjection;
  variants: PublicVariantProjection[];
  hasStock: boolean;
  publishedAt: string | null;
}

export interface PublicProductDetail extends PublicProductCardItem {
  description: string | null;
  requiresExpiry: boolean;
  images: Array<{
    id: string;
    secureUrl: string;
    altText: string | null;
    isPrimary: boolean;
  }>;

  comparisons: Array<{
    id: string;
    platformName: string;
    competitorProductName: string;
    competitorPrice: number;
    deliveryCharge: number | null;
    comparisonType: "identical" | "similar";
    productUrl: string | null;
    lastVerifiedAt: string;
    productSavings: number;
    competitorDeliveryDisplay: string;
  }>;
}

/**
 * Filters, sorts (with sold-out items always placed at the bottom per BR03/T04),
 * and paginates public catalogue items.
 */
export function filterAndSortCatalogueItems(
  items: PublicProductCardItem[],
  query: Partial<CatalogueQuery>,
): {
  items: PublicProductCardItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
} {
  const search = query.search?.trim().toLowerCase() ?? "";
  const category = query.category?.trim().toLowerCase() ?? "";
  const sort = query.sort ?? "featured";
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const displayDiscount = ({ defaultVariant }: PublicProductCardItem) =>
    getDisplayDiscount(defaultVariant.basePrice, defaultVariant.effectivePrice, defaultVariant.originalPrice);

  const filtered = items.filter((item) => {
    if (category && item.categorySlug.toLowerCase() !== category) {
      return false;
    }
    if (query.inStock && !item.hasStock) {
      return false;
    }
    if (query.featured && !item.isFeatured) {
      return false;
    }
    if (query.bestDeal && !item.isBestDeal) {
      return false;
    }
    if (query.onSale && displayDiscount(item).savingsPerUnit <= 0) {
      return false;
    }
    if (
      query.minPrice !== undefined &&
      item.defaultVariant.effectivePrice < query.minPrice
    ) {
      return false;
    }
    if (
      query.maxPrice !== undefined &&
      item.defaultVariant.effectivePrice > query.maxPrice
    ) {
      return false;
    }
    if (search && !matchesSearch(item, categorySearchText(item.categoryName, item.categorySlug), search)) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    // BR03 / T04: Sold-out products always appear at the bottom
    if (a.hasStock !== b.hasStock) {
      return a.hasStock ? -1 : 1;
    }

    switch (sort) {
      case "price_asc":
        return (
          a.defaultVariant.effectivePrice - b.defaultVariant.effectivePrice
        );
      case "price_desc":
        return (
          b.defaultVariant.effectivePrice - a.defaultVariant.effectivePrice
        );
      case "newest":
        return (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
      case "discount":
        return displayDiscount(b).percentOff - displayDiscount(a).percentOff || a.name.localeCompare(b.name);
      case "featured":
      default:
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return a.name.localeCompare(b.name);
    }
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;

  return {
    items: sorted.slice(offset, offset + limit),
    total,
    page,
    limit,
    totalPages,
  };
}

async function loadActiveDiscountRules(supabase: ReturnType<typeof createPublicClient>): Promise<ActiveDiscountRule[]> {
  const [{ data: campaigns }, { data: targets }] = await Promise.all([
    supabase
      .from("discount_campaigns")
      .select("*")
      .eq("is_active", true),
    supabase.from("discount_targets").select("*"),
  ]);

  return buildDiscountRules(campaigns ?? [], targets ?? []);
}

function isMissingRelationError(error: {
  code?: string | null;
  message?: string | null;
}): boolean {
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    (error.message?.includes("schema cache") ?? false) ||
    (error.message?.includes("does not exist") ?? false)
  );
}

export async function listPublicCategories() {
  await connection();
  return readCachedCategories();
}

async function readCachedCategories() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  cacheTag(PUBLIC_CATEGORIES_TAG);
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, description, image_url, display_order")
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    if (isMissingRelationError(error)) {
      return [];
    }
    console.error("[storefront] Failed to load categories:", error.code, error.message);
    throw new AppError("DB_ERROR", "Failed to load categories.", 500);
  }
  return data ?? [];
}

export async function getPublicStoreInfo() {
  await connection();
  return readCachedStoreInfo();
}

async function readCachedStoreInfo() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  cacheTag(PUBLIC_STORE_INFO_TAG);
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("public_store_settings")
    .select("*")
    .maybeSingle();

  if (error) {
    if (isMissingRelationError(error)) {
      return null;
    }
    console.error("[storefront] Failed to load store settings:", error.code, error.message);
    throw new AppError("DB_ERROR", "Failed to load store settings.", 500);
  }
  return data;
}

export async function listPublicOffers() {
  await connection();
  const supabase = createPublicClient();
  const nowMs = Date.now();
  const [{ data: discounts }, { data: coupons }] = await Promise.all([
    supabase
      .from("discount_campaigns")
      .select("id, name, description, scope, type, value, starts_at, ends_at, is_active")
      .eq("is_active", true),
    supabase
      .from("coupons")
      .select("id, code, name, description, type, value, minimum_cart_value, starts_at, ends_at, is_active")
      .eq("is_active", true)
      .eq("is_public", true),
  ]);

  return {
    discounts: (discounts ?? []).filter((d) =>
      isWithinOfferWindow(
        { isActive: d.is_active, startsAt: d.starts_at, endsAt: d.ends_at },
        nowMs,
      ),
    ),
    coupons: (coupons ?? []).filter((c) =>
      isWithinOfferWindow(
        { isActive: c.is_active, startsAt: c.starts_at, endsAt: c.ends_at },
        nowMs,
      ),
    ),
  };
}

async function loadComboCapacities(
  supabase: ReturnType<typeof createPublicClient>,
  variantIds: string[],
) {
  const capacities = new Map<string, number>();
  if (!variantIds.length) return capacities;
  const { data: components } = await supabase
    .from("combo_components")
    .select("combo_variant_id, component_variant_id, quantity_required")
    .in("combo_variant_id", variantIds);
  if (!components?.length) return capacities;

  const componentIds = [...new Set(components.map((row) => row.component_variant_id))];
  const { data: variants } = await supabase
    .from("product_variants")
    .select("id, product_id, stock_quantity, is_active, expiry_date")
    .in("id", componentIds);
  const compProductIds = [...new Set((variants ?? []).map((v) => v.product_id))];
  const { data: compProducts } = compProductIds.length > 0
    ? await supabase
        .from("products")
        .select("id, requires_expiry, status")
        .in("id", compProductIds)
    : { data: [] };
  const productsById = new Map((compProducts ?? []).map((p) => [p.id, p]));
  const variantsById = new Map((variants ?? []).map((variant) => [variant.id, variant]));
  const rowsByCombo = new Map<string, typeof components>();
  for (const row of components) {
    const rows = rowsByCombo.get(row.combo_variant_id) ?? [];
    rows.push(row);
    rowsByCombo.set(row.combo_variant_id, rows);
  }
  for (const [id, rows] of rowsByCombo) {
    capacities.set(id, computeComboCapacity(rows.map((row) => {
      const component = variantsById.get(row.component_variant_id);
      const compProduct = component ? productsById.get(component.product_id) : undefined;
      return {
        stockQuantity: component?.stock_quantity ?? null,
        quantityRequired: row.quantity_required,
        isActive: Boolean(component?.is_active && compProduct?.status === "published"),
        requiresExpiry: compProduct?.requires_expiry ?? false,
        expiryDate: component?.expiry_date ?? null,
      };
    })));
  }
  return capacities;
}

export type PublicSearchSuggestions = {
  items: { id: string; slug: string; name: string; category: { slug: string; name: string }; thumbnailUrl: string | null }[];
  collections: { id: string; slug: string; name: string; thumbnailUrl: string | null }[];
};

async function readCachedSearchCatalog() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  cacheTag(PUBLIC_CATEGORIES_TAG, "public-catalogue");
  const db = createPublicClient();
  const [{ data, error }, categories] = await Promise.all([
    db.from("products")
      .select("id, slug, name, brand, sku, category_id, is_featured, type, requires_expiry, product_variants!inner(id, stock_quantity, expiry_date)")
      .eq("status", "published")
      .eq("product_variants.is_active", true)
      .not("product_variants.selling_price", "is", null)
      .overrideTypes<SearchCandidate[], { merge: false }>(),
    listPublicCategories(),
  ]);
  if (error && !isMissingRelationError(error)) {
    throw new AppError("DB_ERROR", "Failed to load search suggestions.", 500);
  }
  return { products: data ?? [], categories };
}

async function readCachedProductThumbnails(productIds: string[]) {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  cacheTag("public-catalogue");
  if (!productIds.length) return [] as Array<{ product_id: string; secure_url: string }>;
  const db = createPublicClient();
  const { data } = await db.from("product_images")
    .select("product_id, secure_url").in("product_id", productIds)
    .order("is_primary", { ascending: false }).order("display_order");
  return data ?? [];
}

export async function listPublicSearchSuggestions(term: string): Promise<PublicSearchSuggestions> {
  const db = createPublicClient();
  const { products: allProducts, categories } = await readCachedSearchCatalog();
  const categoriesById = new Map(categories.map((category) => [
    category.id, { ...category, searchText: categorySearchText(category.name, category.slug) },
  ]));
  const search = term.toLowerCase();
  const matches = allProducts.filter((product) => {
    const category = product.category_id ? categoriesById.get(product.category_id) : undefined;
    return category !== undefined && matchesSearch(product, category.searchText, search);
  });
  const capacities = await loadComboCapacities(db, matches.flatMap((product) =>
    product.type === "combo" ? product.product_variants.map(({ id }) => id) : [],
  ));
  const products = matches
    .map((product) => ({
      product,
      hasStock: product.product_variants.some((variant) =>
        getVariantAvailability(product, variant, capacities).availableStock > 0,
      ),
    }))
    .sort((a, b) => Number(b.hasStock) - Number(a.hasStock)
      || Number(b.product.name.toLowerCase().startsWith(search)) - Number(a.product.name.toLowerCase().startsWith(search))
      || Number(b.product.is_featured) - Number(a.product.is_featured)
      || a.product.name.localeCompare(b.product.name))
    .slice(0, 5)
    .map(({ product }) => product);
  const imageRows = await readCachedProductThumbnails(products.map(({ id }) => id));
  const thumbnails = new Map<string, string>();
  for (const { product_id, secure_url } of imageRows) {
    if (!thumbnails.has(product_id)) thumbnails.set(product_id, secure_url);
  }
  const items = products.map(({ id, slug, name, category_id }) => {
    const category = categoriesById.get(category_id!)!;
    return { id, slug, name, category: { slug: category.slug, name: category.name }, thumbnailUrl: thumbnails.get(id) ?? null };
  });
  const collections = [...categoriesById.values()]
    .filter(({ searchText }) => searchText.includes(search))
    .sort((a, b) => Number(b.searchText.startsWith(search)) - Number(a.searchText.startsWith(search)))
    .slice(0, 5)
    .map(({ id, slug, name, image_url }) => ({
      id, slug, name,
      thumbnailUrl: image_url || items.find((item) => item.category.slug === slug && item.thumbnailUrl)?.thumbnailUrl || null,
    }));
  return { items, collections };
}

export async function listPublicCatalogue(
  query: Partial<CatalogueQuery>,
  categoriesPromise = listPublicCategories(),
) {
  await connection();
  const categories = await categoriesPromise;
  return readCachedCatalogue(query, categories);
}

async function readCachedCatalogue(
  query: Partial<CatalogueQuery>,
  categories: Awaited<ReturnType<typeof listPublicCategories>>,
) {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  cacheTag(PUBLIC_CATEGORIES_TAG, "public-catalogue");
  const supabase = createPublicClient();
  const category = query.category?.trim().toLowerCase();
  const scopedCategories = category
    ? categories.filter((row) => row.slug.toLowerCase() === category).map((row) => row.id)
    : [];
  if (category && !scopedCategories.length) return filterAndSortCatalogueItems([], query);

  const productQuery = supabase
    .from("products")
    .select("id, sku, name, slug, category_id, brand, type, is_featured, is_best_deal, is_clearance, requires_expiry, published_at")
    .eq("status", "published");
  const productsPromise = Promise.resolve(category ? productQuery.in("category_id", scopedCategories) : productQuery);
  const search = query.search?.trim().toLowerCase();
  let matchingIds: string[] | undefined;
  if (search) {
    const { data, error } = await productsPromise;
    if (!error) {
      const categoryNames = new Map(categories.map(({ id, name, slug }) => [id, categorySearchText(name, slug)]));
      matchingIds = (data ?? []).filter((product) => {
        const categoryName = product.category_id ? categoryNames.get(product.category_id) : undefined;
        return categoryName !== undefined && matchesSearch(product, categoryName, search);
      }).map(({ id }) => id);
      if (!matchingIds.length) return filterAndSortCatalogueItems([], query);
    }
  }

  // Bound the URL length for broad searches. Final filtering still uses the same rules.
  const scopedProducts = matchingIds && matchingIds.length <= 100 ? matchingIds : undefined;
  const variantQuery = supabase
    .from("product_variants")
    .select(`id, product_id, sku, name, attributes, selling_price, original_price, stock_quantity, selling_unit, units_per_pack, low_stock_threshold, expiry_date, is_default${category && !scopedProducts ? ", products!inner()" : ""}`)
    .eq("is_active", true);
  const imageQuery = supabase
    .from("product_images")
    .select(`product_id, secure_url, is_primary${category && !scopedProducts ? ", products!inner()" : ""}`)
    .order("display_order", { ascending: true });

  if (scopedProducts) {
    variantQuery.in("product_id", scopedProducts);
    imageQuery.in("product_id", scopedProducts);
  } else if (category) {
    variantQuery.in("products.category_id", scopedCategories).eq("products.status", "published");
    imageQuery.in("products.category_id", scopedCategories).eq("products.status", "published");
  }

  const [
    { data: products, error: prodError },
    { data: variantRows },
    { data: imageRows },
    campaigns,
  ] = await Promise.all([
    productsPromise,
    variantQuery.overrideTypes<CatalogueVariant[], { merge: false }>(),
    imageQuery.overrideTypes<CatalogueImageRow[], { merge: false }>(),
    loadActiveDiscountRules(supabase),
  ]);

  if (prodError) {
    if (isMissingRelationError(prodError)) {
      return filterAndSortCatalogueItems([], query);
    }
    throw new AppError("DB_ERROR", "Failed to load catalogue.", 500);
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const imageByProduct = new Map<
    string,
    { primary: string; secondary: string | null }
  >();
  for (const img of imageRows ?? []) {
    const existing = imageByProduct.get(img.product_id);
    if (!existing) {
      imageByProduct.set(img.product_id, {
        primary: img.secure_url,
        secondary: null,
      });
    } else if (img.is_primary) {
      imageByProduct.set(img.product_id, {
        primary: img.secure_url,
        secondary: existing.primary,
      });
    } else if (!existing.secondary) {
      existing.secondary = img.secure_url;
    }
  }

  const variantsByProduct = new Map<string, Array<PricedVariant & { product_id: string }>>();
  for (const v of variantRows ?? []) {
    if (v.selling_price === null) continue;
    const list = variantsByProduct.get(v.product_id) ?? [];
    list.push({ ...v, selling_price: v.selling_price });
    variantsByProduct.set(v.product_id, list);
  }

  const nowMs = Date.now();
  const cards: PublicProductCardItem[] = [];
  const comboVariantIds = (products ?? [])
    .filter((product) => product.type === "combo")
    .flatMap((product) => (variantsByProduct.get(product.id) ?? []).map((variant) => variant.id));
  const comboCapacities = await loadComboCapacities(supabase, comboVariantIds);

  for (const product of products ?? []) {
    const category = product.category_id ? categoryMap.get(product.category_id) : undefined;
    if (!category) continue;
    const prodVariants = variantsByProduct.get(product.id) ?? [];
    if (prodVariants.length === 0) continue;

    const projectedVariants = prodVariants.map((variant) =>
      projectVariant(product, variant, campaigns, nowMs, comboCapacities),
    );
    const projectedDefault = projectedVariants.find((variant) => variant.isDefault) ?? projectedVariants[0];
    const hasStock = projectedVariants.some((v) => v.isAvailable);

    cards.push({
      id: product.id,
      sku: product.sku,
      name: product.name,
      slug: product.slug,
      categoryId: category.id,
      categoryName: category.name,
      categorySlug: category.slug,
      brand: product.brand,
      type: product.type,
      isFeatured: product.is_featured,
      isBestDeal: product.is_best_deal,
      isClearance: product.is_clearance,
      primaryImageUrl: imageByProduct.get(product.id)?.primary ?? null,
      secondaryImageUrl: imageByProduct.get(product.id)?.secondary ?? null,
      defaultVariant: projectedDefault,
      variants: projectedVariants,
      hasStock,
      publishedAt: product.published_at,
    });
  }

  return filterAndSortCatalogueItems(cards, query);
}

export async function getPublicProductBySlug(
  slug: string,
): Promise<PublicProductDetail | null> {
  await connection();
  return readCachedProductBySlug(slug);
}

async function readCachedProductBySlug(
  slug: string,
): Promise<PublicProductDetail | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  cacheTag(PUBLIC_CATEGORIES_TAG, "public-catalogue");
  const supabase = createPublicClient();
  const { data: product, error } = await supabase
    .from("products")
    .select("id, sku, name, slug, category_id, description, brand, type, is_featured, is_best_deal, is_clearance, requires_expiry, published_at")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load product.", 500);
  }
  if (!product) return null;

  const [
    { data: category },
    { data: variants },
    { data: images },
    { data: comparisons },
    campaigns,
  ] = await Promise.all([
    product.category_id
      ? supabase
          .from("categories")
          .select("id, name, slug")
          .eq("id", product.category_id)
          .eq("is_active", true)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("product_variants")
      .select("id, product_id, sku, name, attributes, selling_price, original_price, stock_quantity, selling_unit, units_per_pack, low_stock_threshold, expiry_date, is_default, is_active")
      .eq("product_id", product.id)
      .eq("is_active", true)
      .order("is_default", { ascending: false }),
    supabase
      .from("product_images")
      .select("id, secure_url, alt_text, is_primary, display_order")
      .eq("product_id", product.id)
      .order("display_order", { ascending: true }),
    supabase
      .from("product_price_comparisons")
      .select("*")
      .eq("product_id", product.id)
      .eq("is_active", true)
      .order("last_verified_at", { ascending: false }),
    loadActiveDiscountRules(supabase),
  ]);

  if (!category || !variants || variants.length === 0) {
    return null;
  }

  const nowMs = Date.now();

  const comboCapacities = await loadComboCapacities(
    supabase,
    product.type === "combo" ? variants.map((variant) => variant.id) : [],
  );

  const pricedVariants = variants.filter(
    (variant): variant is typeof variant & { selling_price: number } => variant.selling_price !== null,
  );
  if (!pricedVariants.length) return null;
  const projectedVariants = pricedVariants.map((variant) =>
    projectVariant(product, variant, campaigns, nowMs, comboCapacities),
  );

  const defaultVariant =
    projectedVariants.find((v) => v.isDefault) ?? projectedVariants[0];

  const projectedComparisons = (comparisons ?? []).map((comp) => {
    const savings = computeCompetitorSavings({
      ourEffectivePrice: defaultVariant.effectivePrice,
      competitorPrice: comp.competitor_price,
      competitorDeliveryCharge: comp.delivery_charge,
    });
    return {
      id: comp.id,
      platformName: comp.platform_name,
      competitorProductName: comp.competitor_product_name,
      competitorPrice: comp.competitor_price,
      deliveryCharge: comp.delivery_charge,
      comparisonType: comp.comparison_type,
      productUrl: comp.product_url,
      lastVerifiedAt: comp.last_verified_at,
      productSavings: savings.productSavings,
      competitorDeliveryDisplay: savings.competitorDeliveryDisplay,
    };
  });

  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    slug: product.slug,
    categoryId: category.id,
    categoryName: category.name,
    categorySlug: category.slug,
    brand: product.brand,
    type: product.type,
    isFeatured: product.is_featured,
    isBestDeal: product.is_best_deal,
    isClearance: product.is_clearance,
    description: product.description,
    requiresExpiry: product.requires_expiry,
    primaryImageUrl:
      images?.find((i) => i.is_primary)?.secure_url ??
      images?.[0]?.secure_url ??
      null,
    images: (images ?? []).map((img) => ({
      id: img.id,
      secureUrl: img.secure_url,
      altText: img.alt_text,
      isPrimary: img.is_primary,
    })),
    variants: projectedVariants,
    defaultVariant,
    hasStock: projectedVariants.some((v) => v.isAvailable),
    publishedAt: product.published_at,
    comparisons: projectedComparisons,
  };
}
