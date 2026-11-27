import { z } from "zod";

export const stockReasonSchema = z.enum([
  "initial_stock",
  "new_stock",
  "sold",
  "damaged",
  "lost",
  "expired",
  "correction",
]);

export const MAX_STOCK_QUANTITY = 2_147_483_647;
const stockQuantity = z.number().int().min(0).max(MAX_STOCK_QUANTITY);

const adjustmentFields = z.object({
  operationId: z.string().uuid("operationId must be a valid UUID."),
  variantId: z.string().uuid("variantId must be a valid UUID."),
  notes: z.string().trim().max(500).nullable().optional(),
});

const deltaStockSchema = adjustmentFields.extend({
  mode: z.literal("delta").optional(),
  reason: stockReasonSchema,
  quantityChange: z.coerce
    .number()
    .int()
    .min(-MAX_STOCK_QUANTITY)
    .max(MAX_STOCK_QUANTITY)
    .refine((val) => val !== 0, "quantityChange cannot be zero."),
  isComboSale: z.boolean().default(false),
}).refine((input) => {
  if (input.reason === "correction") return true;
  if (input.reason === "initial_stock" || input.reason === "new_stock") return input.quantityChange > 0;
  return input.quantityChange < 0;
}, {
  path: ["quantityChange"],
  message: "The stock change must match the selected reason.",
});

export const adjustStockSchema = z.discriminatedUnion("mode", [
  deltaStockSchema,
  adjustmentFields.extend({
    mode: z.literal("count"),
    expectedQuantity: stockQuantity.nullable(),
    quantity: stockQuantity,
  }),
]);

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
export type StockReason = z.infer<typeof stockReasonSchema>;
