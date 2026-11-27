import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type { ComboComponentInput } from "@/features/combos/schemas";
import type { Database } from "@/types/database.types";

export type ComboComponentRow =
  Database["public"]["Tables"]["combo_components"]["Row"];

/**
 * Computes combo capacity per BR07: minimum floor(stock / required_quantity).
 * Returns 0 if no components or any component has unknown/inactive stock.
 */
export function computeComboCapacity(
  components: Array<{
    stockQuantity: number | null;
    quantityRequired: number;
    isActive?: boolean;
  }>,
): number {
  if (components.length === 0) return 0;

  let minCapacity = Infinity;
  for (const component of components) {
    if (
      component.isActive === false ||
      component.stockQuantity === null ||
      component.quantityRequired <= 0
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
    return { ok: false, shortages };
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

  const { error: deleteError } = await supabase
    .from("combo_components")
    .delete()
    .eq("combo_variant_id", comboVariantId);

  if (deleteError) {
    throw new AppError("DB_ERROR", "Failed to update combo components.", 500);
  }

  const { data, error: insertError } = await supabase
    .from("combo_components")
    .insert(
      components.map((comp) => ({
        combo_variant_id: comboVariantId,
        component_variant_id: comp.componentVariantId,
        quantity_required: comp.quantityRequired,
      })),
    )
    .select("*");

  if (insertError || !data) {
    if (insertError?.message.includes("Nested combos")) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Nested combos are not allowed.",
        400,
      );
    }
    throw new AppError(
      "DB_ERROR",
      insertError?.message ?? "Failed to save combo components.",
      400,
    );
  }

  return data;
}
