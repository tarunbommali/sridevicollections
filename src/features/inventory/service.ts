import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type { AdjustStockInput } from "@/features/inventory/schemas";
import type { Database } from "@/types/database.types";
import { computeComboCapacity } from "@/features/combos/service";

type StockMovementRow =
  Database["public"]["Tables"]["stock_movements"]["Row"];

type ExpiryStatus = "none" | "ok" | "expiring_soon" | "expired";

/**
 * Evaluates expiry status against the current IST calendar date (BR04 / T39).
 */
export function getExpiryStatus(
  expiryDate: string | null,
  todayIst: string = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date()),
): ExpiryStatus {
  if (!expiryDate) return "none";
  if (expiryDate <= todayIst) return "expired";

  const expiryMs = Date.parse(`${expiryDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIst}T00:00:00Z`);
  const daysRemaining = Math.ceil((expiryMs - todayMs) / (24 * 60 * 60 * 1000));
  if (daysRemaining <= 30) return "expiring_soon";
  return "ok";
}

export interface InventoryItemSummary {
  variantId: string;
  productId: string;
  productName: string;
  productSku: string;
  productType: string;
  productStatus: string;
  variantName: string;
  variantSku: string;
  stockQuantity: number | null;
  lowStockThreshold: number;
  isLowStock: boolean;
  expiryDate: string | null;
  requiresExpiry: boolean;
  expiryStatus: ExpiryStatus;
  categoryId: string;
  categoryName: string;
  thumbnailUrl: string | null;
  sellingUnit: Database["public"]["Enums"]["selling_unit"];
}

async function readAll<T>(read: (from: number, to: number) => PromiseLike<{
  data: T[] | null;
  error: unknown;
}>): Promise<T[]> {
  const items: T[] = [];
  const batchSize = 500;
  for (let from = 0; ; from += batchSize) {
    const { data, error } = await read(from, from + batchSize - 1);
    if (error || !data) throw new AppError("DB_ERROR", "Failed to load inventory.", 500);
    items.push(...data);
    if (data.length < batchSize) return items;
  }
}

export async function listInventoryItems(filters?: {
  lowStockOnly?: boolean;
  expiringOnly?: boolean;
}): Promise<InventoryItemSummary[]> {
  const supabase = await createClient();
  const [products, variants, categories, images, components] = await Promise.all([
    readAll((from, to) => supabase.from("products")
      .select("id, name, sku, type, status, category_id, requires_expiry")
      .neq("status", "archived").order("id").range(from, to)),
    readAll((from, to) => supabase.from("product_variants")
      .select("id, product_id, name, sku, stock_quantity, low_stock_threshold, expiry_date, selling_unit")
      .eq("is_active", true).order("id").range(from, to)),
    readAll((from, to) => supabase.from("categories").select("id, name").order("id").range(from, to)),
    readAll((from, to) => supabase.from("product_images").select("product_id, variant_id, secure_url")
      .order("is_primary", { ascending: false }).order("display_order").order("id").range(from, to)),
    readAll((from, to) => supabase.from("combo_components")
      .select("combo_variant_id, component_variant_id, quantity_required").order("id").range(from, to)),
  ]);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const variantMap = new Map(variants.map((v) => [v.id, v]));
  const imagesByKey = new Map<string, string>();
  for (const image of images) {
    if (!imagesByKey.has(image.product_id)) imagesByKey.set(image.product_id, image.secure_url);
    if (image.variant_id && !imagesByKey.has(image.variant_id)) imagesByKey.set(image.variant_id, image.secure_url);
  }
  const componentsByCombo = new Map<string, typeof components>();
  for (const component of components) {
    const group = componentsByCombo.get(component.combo_variant_id) ?? [];
    group.push(component);
    componentsByCombo.set(component.combo_variant_id, group);
  }
  const items: InventoryItemSummary[] = [];

  for (const variant of variants) {
    const product = productMap.get(variant.product_id);
    if (!product) continue;

    const expiryDate = product.requires_expiry ? variant.expiry_date : null;
    const expiryStatus = getExpiryStatus(expiryDate);
    const stockQuantity = product.type === "combo"
      ? computeComboCapacity((componentsByCombo.get(variant.id) ?? []).map((component) => {
        const part = variantMap.get(component.component_variant_id);
        return {
          stockQuantity: part && productMap.has(part.product_id) ? part.stock_quantity : null,
          quantityRequired: component.quantity_required,
        };
      }))
      : variant.stock_quantity;
    const isLowStock =
      stockQuantity !== null && stockQuantity <= variant.low_stock_threshold;

    if (filters?.lowStockOnly && !isLowStock) continue;
    if (
      filters?.expiringOnly &&
      expiryStatus !== "expired" &&
      expiryStatus !== "expiring_soon"
    ) {
      continue;
    }

    items.push({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      productType: product.type,
      productStatus: product.status,
      variantName: variant.name,
      variantSku: variant.sku,
      stockQuantity,
      lowStockThreshold: variant.low_stock_threshold,
      isLowStock,
      expiryDate,
      requiresExpiry: product.requires_expiry,
      expiryStatus,
      categoryId: product.category_id ?? "",
      categoryName: product.category_id ? (categoryMap.get(product.category_id) ?? "—") : "Unassigned",
      thumbnailUrl: imagesByKey.get(variant.id) ?? imagesByKey.get(product.id) ?? null,
      sellingUnit: variant.selling_unit,
    });
  }

  return items.sort((a, b) => a.productName.localeCompare(b.productName) || a.variantSku.localeCompare(b.variantSku));
}

export type InventoryHistoryEntry = StockMovementRow & { adjustedBy: string | null; componentSku: string | null };

export async function listVariantHistory(variantId: string, limit: number, offset: number): Promise<InventoryHistoryEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("stock_movements").select("*")
    .or(`variant_id.eq.${variantId},combo_variant_id.eq.${variantId}`)
    .order("created_at", { ascending: false }).order("id", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw new AppError("DB_ERROR", "Failed to load stock history.", 500);
  const movements = data ?? [];
  const admins = [...new Set(movements.flatMap((movement) => movement.performed_by ? [movement.performed_by] : []))];
  const components = [...new Set(movements.flatMap((movement) => movement.variant_id !== variantId ? [movement.variant_id] : []))];
  const [profiles, variants] = await Promise.all([
    admins.length ? supabase.from("admin_profiles").select("id, full_name").in("id", admins) : null,
    components.length ? supabase.from("product_variants").select("id, sku").in("id", components) : null,
  ]);
  if (profiles?.error || variants?.error) throw new AppError("DB_ERROR", "Failed to load stock history.", 500);
  const names = new Map<string, string>();
  for (const profile of profiles?.data ?? []) names.set(profile.id, profile.full_name);
  const skus = new Map((variants?.data ?? []).map((variant) => [variant.id, variant.sku]));
  return movements.map((movement) => ({
    ...movement,
    adjustedBy: movement.performed_by ? names.get(movement.performed_by) ?? null : null,
    componentSku: movement.variant_id !== variantId ? skus.get(movement.variant_id) ?? movement.variant_id : null,
  }));
}

export async function listStockMovements(limit = 50): Promise<StockMovementRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stock_movements")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load stock movements.", 500);
  }
  return data ?? [];
}

/**
 * Executes an atomic, idempotent stock adjustment or combo sale via PostgreSQL RPC.
 */
export async function adjustVariantStock(
  input: AdjustStockInput,
): Promise<StockMovementRow[]> {
  const supabase = await createClient();

  if (input.mode === "count") {
    const { data, error } = await supabase.rpc("set_counted_stock", {
      p_operation_id: input.operationId,
      p_variant_id: input.variantId,
      p_expected_quantity: input.expectedQuantity,
      p_quantity: input.quantity,
      p_notes: input.notes ?? null,
    });
    if (error || !data) {
      if (error?.code === "40001" || error?.code === "23505") throw new AppError("CONFLICT", error.message, 409);
      if (error?.code === "P0002") throw new AppError("NOT_FOUND", error.message, 404);
      throw new AppError("VALIDATION_ERROR", error?.message ?? "Stock adjustment failed.", 400);
    }
    return [data];
  }

  if (input.isComboSale) {
    if (input.reason !== "sold" || input.quantityChange >= 0) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Combo sale requires reason 'sold' and negative quantityChange.",
        400,
      );
    }

    const { data, error } = await supabase.rpc("sell_combo", {
      p_operation_id: input.operationId,
      p_combo_variant_id: input.variantId,
      p_quantity: Math.abs(input.quantityChange),
      p_notes: input.notes ?? null,
    });

    if (error) {
      if (error.code === "23505") {
        throw new AppError("CONFLICT", error.message, 409);
      }
      if (error.code === "P0002") {
        throw new AppError("NOT_FOUND", error.message, 404);
      }
      throw new AppError("VALIDATION_ERROR", error.message, 400);
    }

    return data ?? [];
  }

  const { data, error } = await supabase.rpc("adjust_stock", {
    p_operation_id: input.operationId,
    p_variant_id: input.variantId,
    p_reason: input.reason,
    p_quantity_change: input.quantityChange,
    p_notes: input.notes ?? null,
  });

  if (error || !data) {
    if (error?.code === "23505") {
      throw new AppError("CONFLICT", error.message, 409);
    }
    if (error?.code === "P0002") {
      throw new AppError("NOT_FOUND", error.message, 404);
    }
    throw new AppError(
      "VALIDATION_ERROR",
      error?.message ?? "Stock adjustment failed.",
      400,
    );
  }

  return [data];
}
