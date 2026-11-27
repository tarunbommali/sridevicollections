import { z } from "zod";

export const discountScopeSchema = z.enum(["product", "category", "store"]);
export const discountTypeSchema = z.enum([
  "percentage",
  "fixed_amount",
  "fixed_price",
]);

export const createDiscountSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).nullable().optional(),
    scope: discountScopeSchema,
    type: discountTypeSchema,
    value: z.coerce.number().int().positive(),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    isActive: z.boolean().default(true),
    targetProductIds: z.array(z.string().uuid()).default([]),
    targetCategoryIds: z.array(z.string().uuid()).default([]),
  })
  .refine((data) => Date.parse(data.endsAt) > Date.parse(data.startsAt), {
    message: "End date must be after start date.",
  })
  .refine((data) => data.type !== "percentage" || data.value <= 100, {
    message: "Percentage discount cannot exceed 100.",
  })
  .refine(
    (data) =>
      data.scope === "store" ||
      (data.scope === "product" && data.targetProductIds.length > 0) ||
      (data.scope === "category" && data.targetCategoryIds.length > 0),
    {
      message: "Product or category targets are required for non-store discounts.",
    },
  );

export const updateDiscountSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  value: z.coerce.number().int().positive().optional(),
});

export type CreateDiscountInput = z.infer<typeof createDiscountSchema>;
export type UpdateDiscountInput = z.infer<typeof updateDiscountSchema>;
