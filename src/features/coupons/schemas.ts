import { z } from "zod";
import { discountTypeSchema } from "@/features/discounts/schemas";

export const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .transform((value) => value.toUpperCase()),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).nullable().optional(),
    type: discountTypeSchema,
    value: z.coerce.number().int().positive(),
    minimumCartValue: z.coerce.number().int().min(0).default(0),
    appliesToAll: z.boolean().default(true),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    isActive: z.boolean().default(true),
    isPublic: z.boolean().default(false),
    targetProductIds: z.array(z.string().uuid()).default([]),
    targetCategoryIds: z.array(z.string().uuid()).default([]),
  })
  .refine((data) => Date.parse(data.endsAt) > Date.parse(data.startsAt), {
    message: "End date must be after start date.",
  })
  .refine((data) => data.type !== "percentage" || data.value <= 100, {
    message: "Percentage coupon cannot exceed 100.",
  });

export const updateCouponSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
  isPublic: z.boolean().optional(),
  minimumCartValue: z.coerce.number().int().min(0).optional(),
  value: z.coerce.number().int().positive().optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
});

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
