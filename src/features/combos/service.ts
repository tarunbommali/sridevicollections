import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { getExpiryStatus } from "@/features/inventory/service";
import type { ComboComponentInput } from "@/features/combos/schemas";
import type { Database } from "@/types/database.types";

export type ComboComponentRow =
  Database["public"]["Tables"]["combo_components"]["Row"];

/**
 * Computes combo capacity per BR07: minimum floor(stock / required_quantity).
 * Returns 0 if no components or any component has unknown/inactive/expired stock.
 */
export function computeComboCapacity(
  components: Array<{
    stockQuantity: number | null;
    quantityRequired: number;
    isActive?: boolean;
    requiresExpiry?: boolean;
    expiryDate?: string | null;
  }>,
): number {
  if (components.length === 0) return 0;

  let minCapacity = Infinity;
  for (const component of components) {
    if (
      component.isActive === false ||
      component.stockQuantity === null ||
      component.quantityRequired <= 0 ||
      (component.requiresExpiry &&
        (!component.expiryDate || getExpiryStatus(component.expiryDate) === "expired"))
    ) {
      return 0;
    }
    const capacity = Math.floor(
      component.stockQuantity / component.quantityRequired,
    );
    if (capacity < minCapacity) {
      minCapacity = capacity;
    }
  }

  return Number.isFinite(minCapacity) ? Math.max(0, minCapacity) : 0;
}

/**
 * Validates aggregate component demand across standard items and combos (T10 / BR07).
 */
export function validateAggregateComponentDemand(
  cartLines: Array<{ variantId: string; quantity: number }>,
  comboComponentsByVariant: Map<
    string,
    Array<{ componentVariantId: string; quantityRequired: number }>
  >,
  stockByVariant: Map<string, number | null>,
):
  | { ok: true; totalDemandByVariant: Map<string, number> }
  | {
      ok: false;
      totalDemandByVariant: Map<string, number>;
      shortages: Array<{
        variantId: string;
        requested: number;
        available: number;
      }>;
    } {
  const totalDemandByVariant = new Map<string, number>();

  for (const line of cartLines) {
    if (line.quantity <= 0) continue;
    const components = comboComponentsByVariant.get(line.variantId);
    if (components && components.length > 0) {
      for (const component of components) {
        const prev = totalDemandByVariant.get(component.componentVariantId) ?? 0;
        totalDemandByVariant.set(
          component.componentVariantId,
          prev + line.quantity * component.quantityRequired,
        );
      }
    } else {
      const prev = totalDemandByVariant.get(line.variantId) ?? 0;
      totalDemandByVariant.set(line.variantId, prev + line.quantity);
    }
  }

  const shortages: Array<{
    variantId: string;
    requested: number;
    available: number;
  }> = [];

  for (const [variantId, requested] of totalDemandByVariant.entries()) {
    const available = stockByVariant.get(variantId) ?? null;
    if (available === null || available < requested) {
      shortages.push({
        variantId,
        requested,
        available: available ?? 0,
      });
    }
  }

  if (shortages.length > 0) {
    return { ok: false, totalDemandByVariant, shortages };
  }

  return { ok: true, totalDemandByVariant };
}

export async function getComboComponents(
  comboVariantId: string,
): Promise<ComboComponentRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("combo_components")
    .select("*")
    .eq("combo_variant_id", comboVariantId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load combo components.", 500);
  }
  return data ?? [];
}

export async function replaceComboComponents(
  comboVariantId: string,
  components: ComboComponentInput[],
): Promise<ComboComponentRow[]> {
  const supabase = await createClient();

  const seen = new Set<string>();
  for (const comp of components) {
    if (comp.componentVariantId === comboVariantId) {
      throw new AppError(
        "VALIDATION_ERROR",
        "A combo cannot reference itself.",
        400,
      );
    }
    if (seen.has(comp.componentVariantId)) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Duplicate component variant in combo.",
        400,
      );
    }
    seen.add(comp.componentVariantId);
  }

  const { data, error } = await supabase.rpc("replace_combo_components", {
    p_combo_variant_id: comboVariantId,
    p_components: components.map((comp) => ({
      component_variant_id: comp.componentVariantId,
      quantity_required: comp.quantityRequired,
    })),
  });

  if (error || !data) {
    if (error?.message.includes("Nested combos")) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Nested combos are not allowed.",
        400,
      );
    }
    if (error?.code === "P0002") {
      throw new AppError("NOT_FOUND", "Combo variant not found.", 404);
    }
    if (error?.code === "22023") {
      throw new AppError("VALIDATION_ERROR", error.message, 400);
    }
    throw new AppError(
      "DB_ERROR",
      error?.message ?? "Failed to save combo components.",
      400,
    );
  }

  return data;
}
