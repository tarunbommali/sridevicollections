import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type {
  CreateComparisonInput,
  UpdateComparisonInput,
} from "@/features/comparisons/schemas";
import type { Database } from "@/types/database.types";

export type ComparisonRow =
  Database["public"]["Tables"]["product_price_comparisons"]["Row"];

export async function listProductComparisons(
  productId: string,
): Promise<ComparisonRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_price_comparisons")
    .select("*")
    .eq("product_id", productId)
    .order("last_verified_at", { ascending: false });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load price comparisons.", 500);
  }
  return data ?? [];
}

export async function createProductComparison(
  productId: string,
  input: CreateComparisonInput,
): Promise<ComparisonRow> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_price_comparisons")
    .insert({
      product_id: productId,
      variant_id: input.variantId ?? null,
      platform_name: input.platformName,
      competitor_product_name: input.competitorProductName,
      competitor_price: input.competitorPrice,
      delivery_charge: input.deliveryCharge ?? null,
      comparison_type: input.comparisonType,
      product_url: input.productUrl ?? null,
      last_verified_at: input.lastVerifiedAt ?? new Date().toISOString(),
      is_active: input.isActive,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DB_ERROR", "Failed to create price comparison.", 500);
  }
  return data;
}

export async function updateProductComparison(
  id: string,
  input: UpdateComparisonInput,
): Promise<ComparisonRow> {
  const supabase = await createClient();
  const patch: Database["public"]["Tables"]["product_price_comparisons"]["Update"] =
    {};

  if (input.variantId !== undefined) patch.variant_id = input.variantId;
  if (input.platformName !== undefined) patch.platform_name = input.platformName;
  if (input.competitorProductName !== undefined)
    patch.competitor_product_name = input.competitorProductName;
  if (input.competitorPrice !== undefined)
    patch.competitor_price = input.competitorPrice;
  if (input.deliveryCharge !== undefined)
    patch.delivery_charge = input.deliveryCharge;
  if (input.comparisonType !== undefined)
    patch.comparison_type = input.comparisonType;
  if (input.productUrl !== undefined) patch.product_url = input.productUrl;
  if (input.lastVerifiedAt !== undefined)
    patch.last_verified_at = input.lastVerifiedAt;
  if (input.isActive !== undefined) patch.is_active = input.isActive;

  const { data, error } = await supabase
    .from("product_price_comparisons")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new AppError("DB_ERROR", "Failed to update price comparison.", 500);
  }
  if (!data) {
    throw new AppError("NOT_FOUND", "Price comparison not found.", 404);
  }
  return data;
}

export async function deleteProductComparison(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("product_price_comparisons")
    .delete()
    .eq("id", id);

  if (error) {
    throw new AppError("DB_ERROR", "Failed to delete price comparison.", 500);
  }
}
