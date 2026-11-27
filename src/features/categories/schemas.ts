import { z } from "zod";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required.").max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, or hyphens.")
    .optional(),
  description: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).max(9999),
  isActive: z.boolean(),
});

export const createCategorySchema = categorySchema.extend({
  displayOrder: categorySchema.shape.displayOrder.default(0),
  isActive: categorySchema.shape.isActive.default(true),
});

export const categoryThumbnailUrlSchema = z.string().trim().max(2048).refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.origin === "https://res.cloudinary.com" &&
    !url.username && !url.password &&
    /^\/[^/]+\/image\/upload\/.+/.test(url.pathname);
}, "Enter a public Cloudinary image URL.");

export const updateCategorySchema = categorySchema.partial().extend({
  imageUrl: categoryThumbnailUrlSchema.nullable().optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
