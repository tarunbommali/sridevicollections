import { z } from "zod";
import type { ValidatedCartResponse } from "./service";

export const ORDERS_KEY = "slc_orders_v1";
export const ORDER_DRAFT_KEY = "slc_order_whatsapp_v1";

const amount = z.number().nonnegative();
const orderSchema = z.object({
  id: z.uuid(),
  orderReference: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  status: z.enum(["pending", "sent", "cancelled"]),
  currency: z.literal("INR"),
  items: z.array(z.object({
    productId: z.string(), variantId: z.string(), productName: z.string(),
    variantName: z.string(), sku: z.string(), thumbnailUrl: z.string().nullable(),
    quantity: z.number().int().min(1).max(999), unitPrice: amount,
    giftPackQuantity: z.number().int().min(1).max(999).optional(),
    originalUnitPrice: amount.nullable(), sellingUnitPrice: amount, lineTotal: amount,
  })).min(1).max(50),
  subtotal: amount,
  deliveryCharge: amount,
  giftPacking: z.object({ unitPrice: amount, packCount: z.number().int().positive(), charge: amount }).optional(),
  pricing: z.object({
    totalMrp: amount.nullable(),
    productDiscount: amount,
    itemsSubtotal: amount,
    couponCode: z.string().nullable(),
    couponDiscount: amount,
    totalSavings: amount,
    grandTotal: amount,
  }).optional(),
});
export type LocalOrder = z.infer<typeof orderSchema>;

export function getOrderPriceBreakdown(checkout: Pick<ValidatedCartResponse, "pricing" | "lineDetails" | "totalSavings" | "grandTotal">): NonNullable<LocalOrder["pricing"]> {
  const lines = checkout.lineDetails ?? [];
  const couponDiscount = checkout.pricing.couponDiscountTotal ?? 0;
  const totalSavings = checkout.totalSavings ?? 0;
  return {
    totalMrp: lines.some((line) => line.originalUnitPrice !== null)
      ? lines.reduce((sum, line) => sum + Math.max(line.originalUnitPrice ?? 0, line.sellingUnitPrice) * line.quantity, 0)
      : null,
    productDiscount: Math.max(0, totalSavings - couponDiscount),
    itemsSubtotal: checkout.pricing.subtotalAfterAutomaticDiscount ?? checkout.pricing.finalSubtotal,
    couponCode: checkout.pricing.couponCode ?? null,
    couponDiscount,
    totalSavings,
    grandTotal: checkout.grandTotal,
  };
}

export function readLocalOrders(): LocalOrder[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(ORDERS_KEY) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((entry: unknown) => {
      const parsed = orderSchema.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}
