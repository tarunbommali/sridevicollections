import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { createPublicClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type { Database } from "@/types/database.types";

export type DeliveryZoneRow =
  Database["public"]["Tables"]["delivery_zones"]["Row"];
export const PUBLIC_DELIVERY_ZONES_TAG = "public-delivery-zones";

export interface DeliveryCalculationResult {
  eligible: boolean;
  deliveryCharge: number;
  reason: string | null;
  zoneName: string | null;
}

/**
 * Evaluates delivery eligibility and fee per BR11 / BR12 / T15 / T16 / T17:
 * - Pickup: always ₹0 fee and no minimum order.
 * - Delivery: evaluated on subtotal AFTER all discounts, excluding delivery.
 */
export function calculateDeliveryFee(params: {
  fulfillment: "pickup" | "delivery";
  subtotalAfterDiscounts: number;
  pickupEnabled: boolean;
  homeDeliveryEnabled: boolean;
  zone: Pick<
    DeliveryZoneRow,
    "name" | "minimum_order_amount" | "delivery_charge" | "free_delivery_threshold" | "is_active"
  > | null;
}): DeliveryCalculationResult {
  if (params.fulfillment === "pickup") {
    if (!params.pickupEnabled) {
      return {
        eligible: false,
        deliveryCharge: 0,
        reason: "Store pickup is currently unavailable.",
        zoneName: null,
      };
    }
    return {
      eligible: true,
      deliveryCharge: 0,
      reason: null,
      zoneName: "Store Pickup",
    };
  }

  if (!params.homeDeliveryEnabled) {
    return {
      eligible: false,
      deliveryCharge: 0,
      reason: params.pickupEnabled
        ? "Home delivery is currently disabled. Please choose store pickup."
        : "Home delivery is currently unavailable.",
      zoneName: null,
    };
  }

  if (!params.zone || !params.zone.is_active) {
    return {
      eligible: false,
      deliveryCharge: 0,
      reason: params.pickupEnabled
        ? "Delivery is not available for the selected area. Store pickup is available."
        : "Delivery is not available for the selected area.",
      zoneName: null,
    };
  }

  if (params.subtotalAfterDiscounts < params.zone.minimum_order_amount) {
    return {
      eligible: false,
      deliveryCharge: params.zone.delivery_charge,
      reason: `Minimum order for ${params.zone.name} delivery is ₹${params.zone.minimum_order_amount} after discounts.`,
      zoneName: params.zone.name,
    };
  }

  const isFree =
    params.zone.free_delivery_threshold !== null &&
    params.subtotalAfterDiscounts >= params.zone.free_delivery_threshold;

  return {
    eligible: true,
    deliveryCharge: isFree ? 0 : params.zone.delivery_charge,
    reason: null,
    zoneName: params.zone.name,
  };
}

export async function listPublicDeliveryZones(): Promise<DeliveryZoneRow[]> {
  await connection();
  return readCachedDeliveryZones();
}

async function readCachedDeliveryZones(): Promise<DeliveryZoneRow[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    cacheTag(PUBLIC_DELIVERY_ZONES_TAG);
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("delivery_zones")
    .select("*")
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load delivery zones.", 500);
  }
  return data ?? [];
}
