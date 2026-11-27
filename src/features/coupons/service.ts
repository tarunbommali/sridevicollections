import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type { CreateCouponInput, UpdateCouponInput } from "./schemas";
import type { Database } from "@/types/database.types";

export type CouponRow = Database["public"]["Tables"]["coupons"]["Row"];
export type CouponTarget = Pick<Database["public"]["Tables"]["coupon_targets"]["Row"], "coupon_id" | "product_id" | "category_id">;

export async function listAdminCoupons(): Promise<CouponRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
  if (error) throw new AppError("DB_ERROR", "Failed to load coupons.", 500);
  return data ?? [];
}

export async function listAdminCouponTargets(): Promise<CouponTarget[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("coupon_targets").select("coupon_id, product_id, category_id");
  if (error) throw new AppError("DB_ERROR", "Failed to load coupon targets.", 500);
  return data ?? [];
}

async function saveCoupon(id: string | null, input: UpdateCouponInput): Promise<CouponRow> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_admin_coupon", {
    p_id: id,
    p_patch: {
      code: input.code, name: input.name, description: input.description,
      type: input.type, value: input.value, minimum_cart_value: input.minimumCartValue,
      maximum_discount: input.maximumDiscount, applies_to_all: input.appliesToAll,
      starts_at: input.startsAt, ends_at: input.endsAt, is_active: input.isActive, is_public: input.isPublic,
    },
    p_products: input.targetProductIds,
    p_categories: input.targetCategoryIds,
  });
  if (error?.code === "23505") throw new AppError("CONFLICT", "Coupon code already exists.", 409);
  if (error?.code === "P0002") throw new AppError("NOT_FOUND", "Coupon not found.", 404);
  if (error?.code === "23503") throw new AppError("VALIDATION_ERROR", "One of the selected products or categories is unavailable.", 400);
  if (error?.code === "23514") throw new AppError("VALIDATION_ERROR", "Check the coupon dates, discount value, and eligible products or categories.", 400);
  if (error || !data) throw new AppError("DB_ERROR", "Failed to save coupon.", 500);
  return data;
}

export function createAdminCoupon(input: CreateCouponInput) {
  return saveCoupon(null, input);
}

export function updateAdminCoupon(id: string, input: UpdateCouponInput) {
  return saveCoupon(id, input);
}

export async function deleteAdminCoupon(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("coupons").delete().eq("id", id);
  if (error) throw new AppError("DB_ERROR", "Failed to delete coupon.", 500);
}
