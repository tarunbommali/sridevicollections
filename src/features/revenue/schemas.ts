import { z } from "zod";

export const createRevenueEntrySchema = z.object({
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format."),
  amount: z.coerce.number().int().min(0),
  categoryId: z.string().uuid().nullable().optional(),
  description: z.string().trim().max(300).nullable().optional(),
});

export const updateRevenueEntrySchema = z.object({
  entryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  amount: z.coerce.number().int().min(0).optional(),
  description: z.string().trim().max(300).nullable().optional(),
});

export type CreateRevenueEntryInput = z.infer<typeof createRevenueEntrySchema>;
export type UpdateRevenueEntryInput = z.infer<typeof updateRevenueEntrySchema>;
