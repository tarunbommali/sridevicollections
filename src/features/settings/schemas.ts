import { z } from "zod";

export const updateStoreSettingsSchema = z.object({
  whatsappNumber: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || v.replace(/\D/g, "").length >= 10,
      "Enter a valid WhatsApp number with country code.",
    )
    .nullable()
    .optional(),
  orderingEnabled: z.boolean().optional(),
  homeDeliveryEnabled: z.boolean().optional(),
  pickupEnabled: z.boolean().optional(),
  giftPackingFee: z.number().int().min(1).max(2_147_483_647).optional(),
  giftPackingFree: z.boolean().optional(),
  defaultLanguage: z.enum(["en", "te"]).optional(),
  defaultLowStockThreshold: z.coerce.number().int().min(0).max(999).optional(),
  googleSheetsImportUrl: z.string().trim().max(500).nullable().optional(),
  websiteShare: z.object({
    couponId: z.uuid().nullable(),
    messageEn: z.string().trim().max(240),
    messageTe: z.string().trim().max(240),
  }).optional(),
});

export const setPaymentQrSchema = z.object({
  sessionId: z.uuid(),
  publicId: z.string().trim().min(3).max(255),
  assetId: z.string().trim().min(3).max(255),
});

export const deliveryZoneSchema = z.object({
  name: z.string().trim().min(2).max(100),
  minimumOrderAmount: z.coerce.number().int().min(0).default(0),
  deliveryCharge: z.coerce.number().int().min(0).default(0),
  freeDeliveryThreshold: z.coerce.number().int().min(0).nullable().optional(),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

export const updateDeliveryZoneSchema = deliveryZoneSchema.partial();
