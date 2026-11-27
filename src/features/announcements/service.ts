import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type { Database } from "@/types/database.types";

type Table = Database["public"]["Tables"]["announcements"];
export type Announcement = Table["Row"];
export type PublicAnnouncement = Omit<Announcement, "coupon_id" | "is_active"> & { couponCode: string | null };

export async function listAdminAnnouncements() {
  const db = await createClient();
  const { data, error } = await db.from("announcements").select("*").order("starts_at", { ascending: false });
  if (error?.code === "PGRST205" || error?.code === "42P01") return [];
  if (error) throw new AppError("DB_ERROR", "Couldn’t load announcements.", 500);
  return data ?? [];
}

export async function getPublicAnnouncement(): Promise<PublicAnnouncement | null> {
  const db = await createClient();
  const now = new Date().toISOString();
  const { data, error } = await db.from("announcements").select("*")
    .eq("is_active", true).lte("starts_at", now).or(`ends_at.is.null,ends_at.gt.${now}`)
    .order("starts_at", { ascending: false }).order("id").limit(1).maybeSingle();
  if (error?.code === "PGRST205" || error?.code === "42P01") return null;
  if (error) throw new AppError("DB_ERROR", "Couldn’t load the announcement.", 500);
  if (!data) return null;
  const { coupon_id: couponId, is_active: active, ...announcement } = data;
  if (!active) return null;
  const coupon = couponId ? await db.from("coupons").select("code")
    .eq("id", couponId).eq("is_active", true).eq("is_public", true).lte("starts_at", now).gt("ends_at", now).maybeSingle() : null;
  return { ...announcement, couponCode: coupon?.data?.code ?? null };
}

export async function saveAnnouncement(input: Table["Insert"], id?: string) {
  const db = await createClient();
  const query = id ? db.from("announcements").update(input).eq("id", id) : db.from("announcements").insert(input);
  const { data, error } = await query.select("*").single();
  if (error?.code === "23503") throw new AppError("VALIDATION_ERROR", "The linked coupon is unavailable.", 400);
  if (error?.code === "PGRST116") throw new AppError("NOT_FOUND", "Announcement not found.", 404);
  if (error || !data) throw new AppError("DB_ERROR", "Couldn’t save the announcement.", 500);
  return data;
}

export async function deleteAnnouncement(id: string) {
  const db = await createClient();
  const { error } = await db.from("announcements").delete().eq("id", id);
  if (error) throw new AppError("DB_ERROR", "Couldn’t delete the announcement.", 500);
}
