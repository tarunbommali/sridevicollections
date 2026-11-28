import { z } from "zod";

export const catalogueSortSchema = z.enum(["featured", "newest", "price_asc", "price_desc", "discount"]);

export const catalogueQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  inStock: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  featured: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  bestDeal: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  onSale: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  sort: catalogueSortSchema.default("featured"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CatalogueQuery = z.infer<typeof catalogueQuerySchema>;
