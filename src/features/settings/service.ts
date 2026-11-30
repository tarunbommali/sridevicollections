import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import {
  getCloudinaryConfig,
  signCloudinaryParams,
  verifyCloudinaryAsset,
} from "@/lib/cloudinary/server";
import { validateVerifiedImageAsset } from "@/features/images/service";
import { fetchGoogleSheetCsv } from "@/features/imports/google-sheets";
import { isActivePublicCoupon } from "@/features/coupons/availability";
import type { Database } from "@/types/database.types";
import type { z } from "zod";
import type {
  deliveryZoneSchema,
  updateDeliveryZoneSchema,
  updateStoreSettingsSchema,
} from "@/features/settings/schemas";

export type StoreSettingsRow =
  Database["public"]["Tables"]["store_settings"]["Row"];
export type DeliveryZoneRow =
  Database["public"]["Tables"]["delivery_zones"]["Row"];

export async function getAdminStoreSettings(): Promise<StoreSettingsRow> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("store_settings")
    .select("*")
    .eq("id", 1)
    .single();

  if (error || !data) {
    throw new AppError("DB_ERROR", "Failed to load store settings.", 500);
  }
  return data;
}

/**
 * Updates store settings and writes an audit log when whatsapp_number changes (T42).
 * Store name, address, contact_number, and opening_hours remain immutable per BR24.
 */
export async function updateAdminStoreSettings(
  input: z.infer<typeof updateStoreSettingsSchema>,
  adminId: string,
): Promise<StoreSettingsRow> {
  const supabase = await createClient();
  const current = input.whatsappNumber === undefined ? null : await getAdminStoreSettings();

  const patch: Database["public"]["Tables"]["store_settings"]["Update"] = {};
  if (input.whatsappNumber !== undefined) {
    patch.whatsapp_number = input.whatsappNumber || null;
  }
  if (input.orderingEnabled !== undefined)
    patch.ordering_enabled = input.orderingEnabled;
  if (input.homeDeliveryEnabled !== undefined)
    patch.home_delivery_enabled = input.homeDeliveryEnabled;
  if (input.pickupEnabled !== undefined)
    patch.pickup_enabled = input.pickupEnabled;
  if (input.giftPackingFee !== undefined)
    patch.gift_packing_fee = input.giftPackingFee;
  if (input.giftPackingFree !== undefined)
    patch.gift_packing_free = input.giftPackingFree;
  if (input.defaultLanguage !== undefined)
    patch.default_language = input.defaultLanguage;
  if (input.defaultLowStockThreshold !== undefined)
    patch.default_low_stock_threshold = input.defaultLowStockThreshold;
  if (input.websiteShare) {
    const { couponId, messageEn, messageTe } = input.websiteShare;
    if (couponId) {
      const { data: coupon, error } = await supabase.from("coupons")
        .select("is_active, is_public, starts_at, ends_at").eq("id", couponId).maybeSingle();
      if (error) throw new AppError("DB_ERROR", "Failed to check the selected coupon.", 500);
      if (!coupon || !isActivePublicCoupon(coupon)) {
        throw new AppError("VALIDATION_ERROR", "Choose an active public coupon.", 400);
      }
    }
    patch.website_share_coupon_id = couponId;
    patch.website_share_message_en = couponId && messageEn ? messageEn : null;
    patch.website_share_message_te = couponId && messageTe ? messageTe : null;
  }
  if (input.googleSheetsImportUrl !== undefined) {
    if (!input.googleSheetsImportUrl) {
      patch.google_sheets_import_url = null;
      patch.google_sheets_last_fetched_at = null;
    } else {
      const { parsed } = await fetchGoogleSheetCsv(input.googleSheetsImportUrl);
      patch.google_sheets_import_url = parsed.canonicalUrl;
    }
  }

  const { data, error } = await supabase
    .from("store_settings")
    .update(patch)
    .eq("id", 1)
    .select("*")
    .single();

  if (error || !data) {
    if (input.websiteShare && error?.code === "23503") {
      throw new AppError("VALIDATION_ERROR", "The selected coupon is no longer available.", 400);
    }
    if (error?.code === "PGRST204" || error?.code === "42703") {
      throw new AppError(
        "MIGRATION_REQUIRED",
        "The database schema is out of date. Follow the Supabase setup or deployed database cutover guide.",
        503,
      );
    }
    throw new AppError("DB_ERROR", "Failed to update store settings.", 500);
  }

  if (
    current &&
    current.whatsapp_number !== data.whatsapp_number
  ) {
    await supabase.from("admin_audit_logs").insert({
      admin_id: adminId,
      action: "update_whatsapp_number",
      entity_type: "store_settings",
      entity_id: "1",
      previous_values: { whatsapp_number: current.whatsapp_number },
      new_values: { whatsapp_number: data.whatsapp_number },
    });
  }

  return data;
}

/**
 * Generates an authenticated short-lived Cloudinary URL for the private payment QR (T26).
 */
export async function getAuthenticatedPaymentQr() {
  const settings = await getAdminStoreSettings();
  if (!settings.payment_qr_public_id || !settings.payment_qr_asset_id) {
    return { configured: false, url: null, publicId: null };
  }

  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const params = {
    asset_id: settings.payment_qr_asset_id,
    timestamp: String(timestamp),
    expires_at: String(timestamp + 300),
    attachment: "true",
  };
  const query = new URLSearchParams({
    ...params, api_key: apiKey, signature: signCloudinaryParams(params, apiSecret),
  });
  const url = `https://api.cloudinary.com/v1_1/${cloudName}/asset/download?${query}`;
  return {
    configured: true,
    url,
    publicId: settings.payment_qr_public_id,
  };
}

/**
 * Replaces the private payment QR and audits the change (T42).
 */
export async function replacePaymentQr(
  params: { sessionId: string; publicId: string; assetId: string },
  adminId: string,
): Promise<StoreSettingsRow> {
  const supabase = await createClient();
  const { data: session, error } = await supabase
    .from("image_upload_sessions")
    .select("*")
    .eq("id", params.sessionId)
    .eq("admin_id", adminId)
    .eq("purpose", "payment_qr")
    .maybeSingle();
  if (error) throw new AppError("DB_ERROR", "Failed to read QR upload session.", 500);
  if (!session || session.expected_public_id !== params.publicId ||
    (session.status !== "completed" &&
      (session.status !== "pending" || Date.parse(session.expires_at) <= Date.now()))) {
    throw new AppError("VALIDATION_ERROR", "Use the signed upload session for this QR image.", 400);
  }

  const asset = await verifyCloudinaryAsset(params.publicId, "authenticated");
  if (asset.publicId !== params.publicId || asset.assetId !== params.assetId) {
    throw new AppError("VALIDATION_ERROR", "The uploaded QR image does not match this session.", 400);
  }
  if (session.status === "pending" && session.expected_asset_folder && asset.assetFolder !== session.expected_asset_folder) {
    throw new AppError("VALIDATION_ERROR", "QR image folder does not match the signed session.", 400);
  }
  validateVerifiedImageAsset(asset);
  return savePaymentQr(supabase, params.sessionId, asset.publicId, asset.assetId);
}

async function savePaymentQr(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sessionId: string | null,
  publicId: string | null,
  assetId: string | null,
) {
  const { data, error } = await supabase.rpc("set_admin_payment_qr", {
    p_session_id: sessionId, p_public_id: publicId, p_asset_id: assetId,
  });
  if (error || !data) {
    if (error?.code === "22023") throw new AppError("VALIDATION_ERROR", error.message, 400);
    if (error?.code === "42501") throw new AppError("FORBIDDEN", "Active admin access required.", 403);
    throw new AppError("DB_ERROR", "Failed to save payment QR.", 500);
  }

  return data;
}

export async function clearPaymentQr(): Promise<void> {
  await savePaymentQr(await createClient(), null, null, null);
}

export async function listAdminDeliveryZones(): Promise<DeliveryZoneRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("delivery_zones")
    .select("*")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load delivery zones.", 500);
  }
  return data ?? [];
}

export async function createAdminDeliveryZone(
  input: z.infer<typeof deliveryZoneSchema>,
): Promise<DeliveryZoneRow> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("delivery_zones")
    .insert({
      name: input.name,
      minimum_order_amount: input.minimumOrderAmount,
      delivery_charge: input.deliveryCharge,
      free_delivery_threshold: input.freeDeliveryThreshold ?? null,
      is_active: input.isActive,
      display_order: input.displayOrder,
    })
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      throw new AppError("CONFLICT", "Delivery zone already exists.", 409);
    }
    throw new AppError("DB_ERROR", "Failed to create delivery zone.", 500);
  }
  return data;
}

export async function updateAdminDeliveryZone(
  id: string,
  input: z.infer<typeof updateDeliveryZoneSchema>,
): Promise<DeliveryZoneRow> {
  const supabase = await createClient();
  const patch: Database["public"]["Tables"]["delivery_zones"]["Update"] = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.minimumOrderAmount !== undefined)
    patch.minimum_order_amount = input.minimumOrderAmount;
  if (input.deliveryCharge !== undefined)
    patch.delivery_charge = input.deliveryCharge;
  if (input.freeDeliveryThreshold !== undefined)
    patch.free_delivery_threshold = input.freeDeliveryThreshold;
  if (input.isActive !== undefined) patch.is_active = input.isActive;
  if (input.displayOrder !== undefined) patch.display_order = input.displayOrder;

  const { data, error } = await supabase
    .from("delivery_zones")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new AppError("DB_ERROR", "Failed to update delivery zone.", 500);
  }
  if (!data) {
    throw new AppError("NOT_FOUND", "Delivery zone not found.", 404);
  }
  return data;
}

export async function deleteAdminDeliveryZone(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("delivery_zones").delete().eq("id", id);
  if (error) {
    throw new AppError("DB_ERROR", "Failed to delete delivery zone.", 500);
  }
}
