import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type {
  CreateCouponInput,
  UpdateCouponInput,
} from "@/features/coupons/schemas";
import type { Database } from "@/types/database.types";

export type CouponRow = Database["public"]["Tables"]["coupons"]["Row"];

export async function listAdminCoupons(): Promise<CouponRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("coupons")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load coupons.", 500);
  }
  return data ?? [];
}

export async function createAdminCoupon(
  input: CreateCouponInput,
  adminId: string,
): Promise<CouponRow> {
  const supabase = await createClient();
  const { data: coupon, error } = await supabase
    .from("coupons")
    .insert({
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      type: input.type,
      value: input.value,
      minimum_cart_value: input.minimumCartValue,
      applies_to_all: input.appliesToAll,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      is_active: input.isActive,
      is_public: input.isPublic,
      created_by: adminId,
    })
    .select("*")
    .single();

  if (error || !coupon) {
    if (error?.code === "23505") {
      throw new AppError("CONFLICT", "Coupon code already exists.", 409);
    }
    throw new AppError("DB_ERROR", "Failed to create coupon.", 500);
  }

  if (!input.appliesToAll) {
    const targets: Database["public"]["Tables"]["coupon_targets"]["Insert"][] =
      [
        ...input.targetProductIds.map((productId) => ({
          coupon_id: coupon.id,
          product_id: productId,
          category_id: null,
        })),
        ...input.targetCategoryIds.map((categoryId) => ({
          coupon_id: coupon.id,
          product_id: null,
          category_id: categoryId,
        })),
      ];
    if (targets.length > 0) {
      const { error: targetError } = await supabase
        .from("coupon_targets")
        .insert(targets);
      if (targetError) {
        throw new AppError("DB_ERROR", "Failed to save coupon targets.", 500);
      }
    }
  }

  return coupon;
}

export async function updateAdminCoupon(
  id: string,
  input: UpdateCouponInput,
): Promise<CouponRow> {
  const supabase = await createClient();
  const patch: Database["public"]["Tables"]["coupons"]["Update"] = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.description !== undefined) patch.description = input.description;
  if (input.isActive !== undefined) patch.is_active = input.isActive;
  if (input.isPublic !== undefined) patch.is_public = input.isPublic;
  if (input.minimumCartValue !== undefined)
    patch.minimum_cart_value = input.minimumCartValue;
  if (input.value !== undefined) patch.value = input.value;
  if (input.startsAt !== undefined) patch.starts_at = input.startsAt;
  if (input.endsAt !== undefined) patch.ends_at = input.endsAt;

  const { data, error } = await supabase
    .from("coupons")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new AppError("DB_ERROR", "Failed to update coupon.", 500);
  }
  if (!data) {
    throw new AppError("NOT_FOUND", "Coupon not found.", 404);
  }
  return data;
}

export async function deleteAdminCoupon(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("coupons").delete().eq("id", id);

  if (error) {
    throw new AppError("DB_ERROR", "Failed to delete coupon.", 500);
  }
}
