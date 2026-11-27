import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type {
  CreateDiscountInput,
  UpdateDiscountInput,
} from "@/features/discounts/schemas";
import type { Database } from "@/types/database.types";

export type DiscountRow =
  Database["public"]["Tables"]["discount_campaigns"]["Row"];

export async function listAdminDiscounts(): Promise<DiscountRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("discount_campaigns")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load discount campaigns.", 500);
  }
  return data ?? [];
}

export async function createAdminDiscount(
  input: CreateDiscountInput,
  adminId: string,
): Promise<DiscountRow> {
  const supabase = await createClient();
  const { data: discount, error } = await supabase
    .from("discount_campaigns")
    .insert({
      name: input.name,
      description: input.description ?? null,
      scope: input.scope,
      type: input.type,
      value: input.value,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      is_active: input.isActive,
      created_by: adminId,
    })
    .select("*")
    .single();

  if (error || !discount) {
    throw new AppError("DB_ERROR", "Failed to create discount campaign.", 500);
  }

  const targets: Database["public"]["Tables"]["discount_targets"]["Insert"][] =
    input.scope === "product"
      ? input.targetProductIds.map((productId) => ({
          discount_id: discount.id,
          product_id: productId,
          category_id: null,
        }))
      : input.scope === "category"
        ? input.targetCategoryIds.map((categoryId) => ({
            discount_id: discount.id,
            product_id: null,
            category_id: categoryId,
          }))
        : [];

  if (targets.length > 0) {
    const { error: targetError } = await supabase
      .from("discount_targets")
      .insert(targets);
    if (targetError) {
      throw new AppError("DB_ERROR", "Failed to save discount targets.", 500);
    }
  }

  return discount;
}

export async function updateAdminDiscount(
  id: string,
  input: UpdateDiscountInput,
): Promise<DiscountRow> {
  const supabase = await createClient();
  const patch: Database["public"]["Tables"]["discount_campaigns"]["Update"] = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.description !== undefined) patch.description = input.description;
  if (input.isActive !== undefined) patch.is_active = input.isActive;
  if (input.startsAt !== undefined) patch.starts_at = input.startsAt;
  if (input.endsAt !== undefined) patch.ends_at = input.endsAt;
  if (input.value !== undefined) patch.value = input.value;

  const { data, error } = await supabase
    .from("discount_campaigns")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new AppError("DB_ERROR", "Failed to update discount campaign.", 500);
  }
  if (!data) {
    throw new AppError("NOT_FOUND", "Discount campaign not found.", 404);
  }
  return data;
}

export async function deleteAdminDiscount(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("discount_campaigns")
    .delete()
    .eq("id", id);

  if (error) {
    throw new AppError("DB_ERROR", "Failed to delete discount campaign.", 500);
  }
}
