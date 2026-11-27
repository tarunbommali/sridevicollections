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

export const adjustStockSchema = z.object({
  operationId: z.string().uuid("operationId must be a valid UUID."),
  variantId: z.string().uuid("variantId must be a valid UUID."),
  reason: stockReasonSchema,
  quantityChange: z.coerce
    .number()
    .int()
    .refine((val) => val !== 0, "quantityChange cannot be zero."),
  notes: z.string().trim().max(500).nullable().optional(),
  isComboSale: z.boolean().default(false),
});

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
export type StockReason = z.infer<typeof stockReasonSchema>;
