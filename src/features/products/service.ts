import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { generateSku, slugify } from "@/lib/validation/slug";
import type {
  CreateProductInput,
  CreateVariantInput,
  ProductStatusAction,
  UpdateProductInput,
  UpdateVariantInput,
} from "@/features/products/schemas";
import type { Database, ProductStatus } from "@/types/database.types";

type ProductRow = Database["public"]["Tables"]["products"]["Row"];
export type VariantRow = Database["public"]["Tables"]["product_variants"]["Row"];

type ProductListRow = ProductRow & { cover_images?: { secure_url: string }[]; gallery_images?: { id: string }[] };
const productCoverSelect = "cover_images:product_images!product_images_product_id_fkey(secure_url)";

export interface ProductWithVariants extends ProductListRow {
  variants: VariantRow[];
}

/**
 * Validates business rules BR02/BR04/T05 before publishing a product.
 */
export function validatePublishEligibility(
  product: Pick<ProductRow, "status" | "requires_expiry"> & Partial<Pick<ProductRow, "type" | "category_id">>,
  variants: Array<Pick<VariantRow, "is_active" | "stock_quantity" | "selling_price" | "expiry_date" | "name">>,
): { ok: true } | { ok: false; reason: string } {
  if (product.status === "archived") {
    return {
      ok: false,
      reason: "Archived products must be restored to draft before publishing.",
    };
  }

  if ("category_id" in product && !product.category_id) {
    return {
      ok: false,
      reason: "Assign a category before publishing.",
    };
  }

  const activeVariants = variants.filter((variant) => variant.is_active);
  if (activeVariants.length === 0) {
    return {
      ok: false,
      reason: "At least one active variant is required before publishing.",
    };
  }

  const unverifiedVariant = activeVariants.find(
    (variant) => product.type !== "combo" && variant.stock_quantity === null,
  );
  if (unverifiedVariant) {
    return {
      ok: false,
      reason: `Variant "${unverifiedVariant.name}" has unknown stock (null). Verify stock before publishing.`,
    };
  }

  const unpricedVariant = activeVariants.find((variant) => variant.selling_price === null);
  if (unpricedVariant) {
    return {
      ok: false,
      reason: `Variant "${unpricedVariant.name}" has an unknown price. Verify its price before publishing.`,
    };
  }

  if (product.requires_expiry) {
    const missingExpiry = activeVariants.find(
      (variant) => !variant.expiry_date,
    );
    if (missingExpiry) {
      return {
        ok: false,
        reason: `Variant "${missingExpiry.name}" requires an expiry date before publishing.`,
      };
    }
  }

  const names = activeVariants.map((variant) => variant.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) {
    return { ok: false, reason: "Rename or remove duplicate variant names before publishing." };
  }

  return { ok: true };
}

/**
 * Computes the next status and timestamps for BR05/T41 status transitions.
 */
export function resolveStatusTransition(
  action: ProductStatusAction,
  nowIso: string = new Date().toISOString(),
): {
  status: ProductStatus;
  published_at?: string | null;
  archived_at?: string | null;
} {
  switch (action) {
    case "publish":
      return { status: "published", published_at: nowIso, archived_at: null };
    case "unpublish":
      return { status: "unpublished" };
    case "archive":
      return { status: "archived", archived_at: nowIso };
    case "restore":
      return { status: "draft", published_at: null, archived_at: null };
  }
}

export interface AdminProductPageResult {
  products: ProductWithVariants[];
  total: number;
  page: number;
  pageSize: number;
}

async function hydrateProductVariants(
  supabase: Awaited<ReturnType<typeof createClient>>,
  products: ProductListRow[],
): Promise<ProductWithVariants[]> {
  if (products.length === 0) return [];
  const productIds = products.map((p) => p.id);
  const { data: variants, error: variantsError } = await supabase
    .from("product_variants")
    .select("*")
    .in("product_id", productIds)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  if (variantsError) {
    throw new AppError("DB_ERROR", "Failed to load product variants.", 500);
  }

  const byProduct = new Map<string, VariantRow[]>();
  for (const variant of variants ?? []) {
    const list = byProduct.get(variant.product_id) ?? [];
    list.push(variant);
    byProduct.set(variant.product_id, list);
  }

  return products.map((product) => ({
    ...product,
    variants: byProduct.get(product.id) ?? [],
  }));
}

export async function listAdminProductsPage(filters?: {
  search?: string;
  categoryId?: string;
  status?: ProductStatus;
  page?: number;
  pageSize?: number;
  includeGalleryCount?: boolean;
}): Promise<AdminProductPageResult> {
  const supabase = await createClient();
  const page = Math.max(1, Math.floor(filters?.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(filters?.pageSize ?? 25)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const rawTerm = filters?.search?.trim().replace(/[,()]/g, "") ?? "";
  const term = rawTerm.replace(/[\\%_]/g, "\\$&");
  const pattern = `%${term}%`;
  const galleryCount = filters?.includeGalleryCount ? ", gallery_images:product_images!product_images_product_id_fkey(id)" : "";
  const query = supabase
    .from("products")
    .select(term
      ? `*, variants:product_variants(*), ${productCoverSelect}, matching_variants:product_variants()${galleryCount}`
      : `*, variants:product_variants(*), ${productCoverSelect}${galleryCount}`, { count: "exact" })
    .order("updated_at", { ascending: false })
    .order("id")
    .order("is_default", { referencedTable: "variants", ascending: false })
    .order("created_at", { referencedTable: "variants" })
    .order("id", { referencedTable: "variants" })
    .order("is_primary", { referencedTable: "cover_images", ascending: false })
    .order("display_order", { referencedTable: "cover_images" })
    .order("id", { referencedTable: "cover_images" })
    .limit(1, { referencedTable: "cover_images" });

  if (filters?.status) query.eq("status", filters.status);
  if (filters?.categoryId) query.eq("category_id", filters.categoryId);
  if (term) {
    const quotedPattern = JSON.stringify(pattern);
    query.ilike("matching_variants.sku", pattern)
      .or(`name.ilike.${quotedPattern},sku.ilike.${quotedPattern},matching_variants.not.is.null`);
  }

  const { data: products, count, error } = await query.range(from, to)
    .overrideTypes<ProductWithVariants[], { merge: false }>();
  if (error) {
    throw new AppError("DB_ERROR", "Failed to load products.", 500);
  }

  return {
    products: products ?? [],
    total: count ?? products?.length ?? 0,
    page,
    pageSize,
  };
}

export async function listAdminProducts(filters?: {
  search?: string;
  categoryId?: string;
  status?: ProductStatus;
}): Promise<ProductWithVariants[]> {
  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select(`*, ${productCoverSelect}`)
    .order("updated_at", { ascending: false })
    .order("is_primary", { referencedTable: "cover_images", ascending: false })
    .order("display_order", { referencedTable: "cover_images" })
    .order("id", { referencedTable: "cover_images" })
    .limit(1, { referencedTable: "cover_images" });

  if (filters?.status) {
    query = query.eq("status", filters.status);
  }
  if (filters?.categoryId) {
    query = query.eq("category_id", filters.categoryId);
  }
  if (filters?.search) {
    const term = filters.search.trim();
    if (term) {
      query = query.or(`name.ilike.%${term}%,sku.ilike.%${term}%`);
    }
  }

  const { data: products, error } = await query.overrideTypes<ProductListRow[], { merge: false }>();
  if (error) {
    throw new AppError("DB_ERROR", "Failed to load products.", 500);
  }
  return hydrateProductVariants(supabase, products ?? []);
}

export async function getAdminProductById(
  id: string,
): Promise<ProductWithVariants> {
  const supabase = await createClient();
  const { data: product, error } = await supabase
    .from("products")
    .select("*, variants:product_variants(*)")
    .eq("id", id)
    .order("is_default", { referencedTable: "variants", ascending: false })
    .order("created_at", { referencedTable: "variants" })
    .order("id", { referencedTable: "variants" })
    .maybeSingle();

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load product.", 500);
  }
  if (!product) {
    throw new AppError("NOT_FOUND", "Product not found.", 404);
  }

  return product;
}

export async function createAdminProduct(
  input: CreateProductInput,
  adminId: string,
): Promise<ProductWithVariants> {
  const supabase = await createClient();
  const productSku = input.sku?.toUpperCase() ?? generateSku("SLC");
  const slug = input.slug ? slugify(input.slug) : `${slugify(input.name)}-${productSku.slice(-4).toLowerCase()}`;

  const { data: product, error } = await supabase
    .from("products")
    .insert({
      sku: productSku,
      name: input.name,
      slug,
      category_id: input.categoryId,
      description: input.description ?? null,
      brand: input.brand ?? null,
      type: input.type,
      status: "draft",
      is_featured: input.isFeatured,
      is_best_deal: input.isBestDeal,
      gift_packing_eligible: input.giftPackingEligible,
      is_clearance: input.isClearance,
      requires_expiry: input.requiresExpiry,
      created_by: adminId,
      updated_by: adminId,
    })
    .select("*")
    .single();

  if (error || !product) {
    if (error?.code === "23505") {
      throw new AppError("CONFLICT", "Product SKU or slug already exists.", 409);
    }
    throw new AppError("DB_ERROR", "Failed to create product.", 500);
  }

  const variants: VariantRow[] = [];
  if (input.defaultVariant) {
    const variant = await createAdminVariant(product.id, {
      ...input.defaultVariant,
      isDefault: true,
    });
    variants.push(variant);
  }

  return { ...product, variants };
}

export async function updateAdminProduct(
  id: string,
  input: UpdateProductInput,
  adminId: string,
): Promise<ProductRow> {
  const supabase = await createClient();
  const patch: Database["public"]["Tables"]["products"]["Update"] = {
    updated_by: adminId,
  };

  if (input.name !== undefined) patch.name = input.name;
  if (input.slug !== undefined) patch.slug = slugify(input.slug);
  if (input.sku !== undefined) patch.sku = input.sku.toUpperCase();
  if (input.categoryId !== undefined) patch.category_id = input.categoryId;
  if (input.description !== undefined) patch.description = input.description;
  if (input.brand !== undefined) patch.brand = input.brand;
  if (input.type !== undefined) patch.type = input.type;
  if (input.isFeatured !== undefined) patch.is_featured = input.isFeatured;
  if (input.isBestDeal !== undefined) patch.is_best_deal = input.isBestDeal;
  if (input.giftPackingEligible !== undefined) patch.gift_packing_eligible = input.giftPackingEligible;
  if (input.isClearance !== undefined) patch.is_clearance = input.isClearance;
  if (input.requiresExpiry !== undefined) patch.requires_expiry = input.requiresExpiry;

  const { data, error } = await supabase
    .from("products")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      throw new AppError("CONFLICT", "Product SKU or slug already exists.", 409);
    }
    throw new AppError("DB_ERROR", "Failed to update product.", 500);
  }
  if (!data) {
    throw new AppError("NOT_FOUND", "Product not found.", 404);
  }
  return data;
}

export async function transitionAdminProductStatus(
  id: string,
  action: ProductStatusAction,
  adminId: string,
): Promise<ProductRow> {
  const existing = await getAdminProductById(id);
  if (action === "publish") {
    const check = validatePublishEligibility(existing, existing.variants);
    if (!check.ok) {
      throw new AppError("VALIDATION_ERROR", check.reason, 400);
    }
  }

  const transition = resolveStatusTransition(action);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .update({
      ...transition,
      updated_by: adminId,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23514") {
      throw new AppError("VALIDATION_ERROR", error.message, 400);
    }
    throw new AppError("DB_ERROR", "Failed to update product status.", 500);
  }
  return data;
}

export async function createAdminVariant(
  productId: string,
  input: CreateVariantInput,
): Promise<VariantRow> {
  const supabase = await createClient();
  const product = await getAdminProductById(productId);
  if (input.isActive && product.variants.some((variant) =>
    variant.is_active && variant.name.trim().toLowerCase() === input.name.trim().toLowerCase()
  )) {
    throw new AppError("VALIDATION_ERROR", "An active variant with this name already exists for this product.", 400);
  }
  if (product.status === "published" && input.isActive &&
      ((product.type !== "combo" && input.stockQuantity == null) ||
       (product.requires_expiry && !input.expiryDate))) {
    throw new AppError("VALIDATION_ERROR", "Published variants need verified stock and any required expiry date.", 400);
  }

  const variantSku = input.sku?.toUpperCase() ?? generateSku("VAR");
  const { data, error } = await supabase.rpc("create_admin_variant", {
    p_product_id: productId,
    p_variant: {
      sku: variantSku,
      name: input.name,
      attributes: input.attributes,
      selling_price: input.sellingPrice,
      purchase_cost: input.purchaseCost ?? null,
      original_price: input.originalPrice ?? null,
      stock_quantity: input.stockQuantity ?? null,
      selling_unit: input.sellingUnit,
      units_per_pack: input.unitsPerPack,
      low_stock_threshold: input.lowStockThreshold,
      expiry_date: input.expiryDate ?? null,
      is_default: input.isDefault,
      is_active: input.isActive,
    },
  });

  if (error || !data) {
    if (error?.code === "23514") {
      throw new AppError("VALIDATION_ERROR", error.message, 400);
    }
    if (error?.code === "23505") {
      throw new AppError("CONFLICT", "Variant SKU already exists.", 409);
    }
    throw new AppError("DB_ERROR", "Failed to create variant.", 500);
  }
  return data;
}

export async function updateAdminVariant(
  id: string,
  input: UpdateVariantInput,
): Promise<VariantRow> {
  const supabase = await createClient();

  const patch: Database["public"]["Tables"]["product_variants"]["Update"] = {};
  if (input.sku !== undefined) patch.sku = input.sku.toUpperCase();
  if (input.name !== undefined) patch.name = input.name;
  if (input.attributes !== undefined) patch.attributes = input.attributes;
  if (input.sellingPrice !== undefined) patch.selling_price = input.sellingPrice;
  if (input.purchaseCost !== undefined) patch.purchase_cost = input.purchaseCost;
  if (input.originalPrice !== undefined) patch.original_price = input.originalPrice;
  if (input.stockQuantity !== undefined) patch.stock_quantity = input.stockQuantity;
  if (input.sellingUnit !== undefined) patch.selling_unit = input.sellingUnit;
  if (input.unitsPerPack !== undefined) patch.units_per_pack = input.unitsPerPack;
  if (input.lowStockThreshold !== undefined)
    patch.low_stock_threshold = input.lowStockThreshold;
  if (input.expiryDate !== undefined) patch.expiry_date = input.expiryDate;
  if (input.isDefault !== undefined) patch.is_default = input.isDefault;
  if (input.isActive !== undefined) patch.is_active = input.isActive;

  const { data, error } = await supabase.rpc("update_admin_variant", {
    p_variant_id: id,
    p_patch: patch,
  });

  if (error) {
    if (error.code === "23514") throw new AppError("VALIDATION_ERROR", error.message, 400);
    if (error.code === "P0002") throw new AppError("NOT_FOUND", "Variant not found.", 404);
    if (error.code === "23505") {
      throw new AppError("CONFLICT", "Variant SKU already exists.", 409);
    }
    throw new AppError("DB_ERROR", "Failed to update variant.", 500);
  }
  if (!data) {
    throw new AppError("NOT_FOUND", "Variant not found.", 404);
  }
  return data;
}

export async function deleteAdminVariant(id: string): Promise<void> {
  await updateAdminVariant(id, { isActive: false });
}
