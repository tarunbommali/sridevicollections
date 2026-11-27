import { z } from "zod";

export const createComparisonSchema = z.object({
  variantId: z.string().uuid().nullable().optional(),
  platformName: z.string().trim().min(2).max(80),
  competitorProductName: z.string().trim().min(2).max(160),
  competitorPrice: z.coerce.number().int().min(0),
  deliveryCharge: z.coerce.number().int().min(0).nullable().optional(),
  comparisonType: z.enum(["identical", "similar"]),
  productUrl: z.string().url().nullable().optional(),
  lastVerifiedAt: z.string().datetime().optional(),
  isActive: z.boolean().default(true),
});

export const updateComparisonSchema = createComparisonSchema.partial();

export type CreateComparisonInput = z.infer<typeof createComparisonSchema>;
export type UpdateComparisonInput = z.infer<typeof updateComparisonSchema>;
