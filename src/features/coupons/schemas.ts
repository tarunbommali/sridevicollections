import { z } from "zod";
import { discountTypeSchema } from "@/features/discounts/schemas";

const couponFields = z.object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .transform((value) => value.replace(/\s+/g, "").toUpperCase()),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).nullable().optional(),
    type: discountTypeSchema,
    value: z.coerce.number().int().positive().max(2147483647),
    minimumCartValue: z.coerce.number().int().min(0).max(2147483647).default(0),
    maximumDiscount: z.number().int().positive().max(2147483647).nullable().optional(),
    appliesToAll: z.boolean().default(true),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    isActive: z.boolean().default(true),
    isPublic: z.boolean().default(false),
    targetProductIds: z.array(z.string().uuid()).default([]),
    targetCategoryIds: z.array(z.string().uuid()).default([]),
  });
export const createCouponSchema = couponFields
  .refine((data) => Date.parse(data.endsAt) > Date.parse(data.startsAt), {
    message: "End date must be after start date.",
  })
  .refine((data) => data.type !== "percentage" || data.value <= 100, {
    message: "Percentage coupon cannot exceed 100.",
  })
  .refine((data) => data.appliesToAll || data.targetProductIds.length + data.targetCategoryIds.length > 0, {
    message: "Select at least one eligible product or category.",
  });

export const updateCouponSchema = couponFields.partial().extend({
  minimumCartValue: z.coerce.number().int().min(0).max(2147483647).optional(),
  appliesToAll: z.boolean().optional(),
  isActive: z.boolean().optional(),
  isPublic: z.boolean().optional(),
  targetProductIds: z.array(z.uuid()).optional(),
  targetCategoryIds: z.array(z.uuid()).optional(),
}).refine((data) => (data.targetProductIds === undefined) === (data.targetCategoryIds === undefined),
  { message: "Send both target lists when editing coupon eligibility." },
).refine((data) =>
  !data.startsAt || !data.endsAt || Date.parse(data.endsAt) > Date.parse(data.startsAt),
  { message: "End date must be after start date." },
);

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
