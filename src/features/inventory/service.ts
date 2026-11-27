import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type { AdjustStockInput } from "@/features/inventory/schemas";
import type { Database } from "@/types/database.types";

export type StockMovementRow =
  Database["public"]["Tables"]["stock_movements"]["Row"];

export type ExpiryStatus = "none" | "ok" | "expiring_soon" | "expired";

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
  expiryStatus: ExpiryStatus;
}

export async function listInventoryItems(filters?: {
  lowStockOnly?: boolean;
  expiringOnly?: boolean;
}): Promise<InventoryItemSummary[]> {
  const supabase = await createClient();
  const [{ data: products, error: prodError }, { data: variants, error: varError }] =
    await Promise.all([
      supabase
        .from("products")
        .select("id, name, sku, type, status")
        .neq("status", "archived"),
      supabase
        .from("product_variants")
        .select("*")
        .eq("is_active", true)
        .order("updated_at", { ascending: false }),
    ]);

  if (prodError || varError) {
    throw new AppError("DB_ERROR", "Failed to load inventory.", 500);
  }

  const productMap = new Map((products ?? []).map((p) => [p.id, p]));
  const items: InventoryItemSummary[] = [];

  for (const variant of variants ?? []) {
    const product = productMap.get(variant.product_id);
    if (!product) continue;

    const expiryStatus = getExpiryStatus(variant.expiry_date);
    const isLowStock =
      variant.stock_quantity !== null &&
      variant.stock_quantity <= variant.low_stock_threshold;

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
      stockQuantity: variant.stock_quantity,
      lowStockThreshold: variant.low_stock_threshold,
      isLowStock,
      expiryDate: variant.expiry_date,
      expiryStatus,
    });
  }

  return items;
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
