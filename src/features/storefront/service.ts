import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { getExpiryStatus } from "@/features/inventory/service";
import { computeComboCapacity } from "@/features/combos/service";
import {
  computeCompetitorSavings,
  isWithinOfferWindow,
  resolveAutomaticUnitDiscount,
  type ActiveDiscountRule,
} from "@/features/pricing/engine";
import type { CatalogueQuery } from "@/features/storefront/schemas";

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
    if (search) {
      const hay = `${item.name} ${item.brand ?? ""} ${item.sku} ${item.categoryName}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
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

async function loadActiveDiscountRules(): Promise<ActiveDiscountRule[]> {
  const supabase = await createClient();
  const [{ data: campaigns }, { data: targets }] = await Promise.all([
    supabase
      .from("discount_campaigns")
      .select("*")
      .eq("is_active", true),
    supabase.from("discount_targets").select("*"),
  ]);

  const targetByDiscount = new Map<
    string,
    { productIds: string[]; categoryIds: string[] }
  >();
  for (const t of targets ?? []) {
    const entry = targetByDiscount.get(t.discount_id) ?? {
      productIds: [],
      categoryIds: [],
    };
    if (t.product_id) entry.productIds.push(t.product_id);
    if (t.category_id) entry.categoryIds.push(t.category_id);
    targetByDiscount.set(t.discount_id, entry);
  }

  return (campaigns ?? []).map((c) => {
    const t = targetByDiscount.get(c.id);
    return {
      id: c.id,
      name: c.name,
      scope: c.scope,
      type: c.type,
      value: c.value,
      startsAt: c.starts_at,
      endsAt: c.ends_at,
      isActive: c.is_active,
      productIds: t?.productIds ?? [],
      categoryIds: t?.categoryIds ?? [],
    };
  });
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
  const supabase = await createClient();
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
    throw new AppError("DB_ERROR", "Failed to load categories.", 500);
  }
  return data ?? [];
}

export async function getPublicStoreInfo() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("public_store_settings")
    .select("*")
    .maybeSingle();

  if (error) {
    if (isMissingRelationError(error)) {
      return null;
    }
    throw new AppError("DB_ERROR", "Failed to load store settings.", 500);
  }
  return data;
}

export async function listPublicOffers() {
  const supabase = await createClient();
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
  supabase: Awaited<ReturnType<typeof createClient>>,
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
    .select("id, stock_quantity, is_active")
    .in("id", componentIds);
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
      return {
        stockQuantity: component?.stock_quantity ?? null,
        quantityRequired: row.quantity_required,
        isActive: component?.is_active ?? false,
      };
    })));
  }
  return capacities;
}

export async function listPublicCatalogue(query: Partial<CatalogueQuery>) {
  const supabase = await createClient();
  const [
    { data: products, error: prodError },
    categories,
    { data: variants },
    { data: images },
    campaigns,
  ] = await Promise.all([
    supabase
      .from("products")
      .select("id, sku, name, slug, category_id, brand, type, is_featured, is_best_deal, is_clearance, requires_expiry, published_at")
      .eq("status", "published"),
    listPublicCategories(),
    supabase
      .from("product_variants")
      .select("id, product_id, sku, name, attributes, selling_price, original_price, stock_quantity, selling_unit, units_per_pack, low_stock_threshold, expiry_date, is_default, is_active")
      .eq("is_active", true),
    supabase
      .from("product_images")
      .select("id, product_id, secure_url, is_primary, display_order")
      .order("display_order", { ascending: true }),
    loadActiveDiscountRules(),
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
  for (const img of images ?? []) {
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

  const variantsByProduct = new Map<string, Array<NonNullable<typeof variants>[number] & { selling_price: number }>>();
  for (const v of variants ?? []) {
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
    const category = categoryMap.get(product.category_id);
    if (!category) continue;
    const prodVariants = variantsByProduct.get(product.id) ?? [];
    if (prodVariants.length === 0) continue;

    const defaultVar =
      prodVariants.find((v) => v.is_default) ?? prodVariants[0];

    const projectedVariants: PublicVariantProjection[] = prodVariants.map(
      (v) => {
        const auto = resolveAutomaticUnitDiscount(
          {
            productId: product.id,
            categoryId: product.category_id,
            baseUnitPrice: v.selling_price,
          },
          campaigns,
          nowMs,
        );
        const expiryStatus = getExpiryStatus(v.expiry_date);
        const isExpired =
          product.requires_expiry && expiryStatus === "expired";
        const rawStock = product.type === "combo"
          ? comboCapacities.get(v.id) ?? 0
          : v.stock_quantity ?? 0;
        const availableStock = isExpired ? 0 : rawStock;

        return {
          id: v.id,
          sku: v.sku,
          name: v.name,
          attributes:
            (v.attributes as Record<string, unknown> | null) ?? {},
          basePrice: v.selling_price,
          effectivePrice: auto.effectiveUnitPrice,
          discountName: auto.discountName,
          originalPrice: v.original_price,
          availableStock,
          isAvailable: availableStock > 0 && !isExpired,
          isExpired,
          sellingUnit: v.selling_unit,
          unitsPerPack: v.units_per_pack,
          lowStockThreshold: v.low_stock_threshold,
          expiryDate: v.expiry_date,
          isDefault: v.is_default,
        };
      },
    );

    const projectedDefault =
      projectedVariants.find((v) => v.id === defaultVar.id) ??
      projectedVariants[0];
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
  const supabase = await createClient();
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
    supabase
      .from("categories")
      .select("id, name, slug")
      .eq("id", product.category_id)
      .eq("is_active", true)
      .maybeSingle(),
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
    loadActiveDiscountRules(),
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
  const projectedVariants: PublicVariantProjection[] = pricedVariants.map((v) => {
    const auto = resolveAutomaticUnitDiscount(
      {
        productId: product.id,
        categoryId: product.category_id,
        baseUnitPrice: v.selling_price,
      },
      campaigns,
      nowMs,
    );
    const expiryStatus = getExpiryStatus(v.expiry_date);
    const isExpired = product.requires_expiry && expiryStatus === "expired";
    const rawStock = product.type === "combo"
      ? comboCapacities.get(v.id) ?? 0
      : v.stock_quantity ?? 0;
    const availableStock = isExpired ? 0 : rawStock;

    return {
      id: v.id,
      sku: v.sku,
      name: v.name,
      attributes: (v.attributes as Record<string, unknown> | null) ?? {},
      basePrice: v.selling_price,
      effectivePrice: auto.effectiveUnitPrice,
      discountName: auto.discountName,
      originalPrice: v.original_price,
      availableStock,
      isAvailable: availableStock > 0 && !isExpired,
      isExpired,
      sellingUnit: v.selling_unit,
      unitsPerPack: v.units_per_pack,
      lowStockThreshold: v.low_stock_threshold,
      expiryDate: v.expiry_date,
      isDefault: v.is_default,
    };
  });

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
