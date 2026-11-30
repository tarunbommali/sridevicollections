import { z } from "zod";

export const productStatusSchema = z.enum([
  "draft",
  "published",
  "unpublished",
  "archived",
]);

const productTypeSchema = z.enum(["standard", "combo"]);

export const sellingUnitSchema = z.enum([
  "piece",
  "pair",
  "pack",
  "dozen",
  "set",
  "combo",
]);

const variantFields = z.object({
  sku: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(1, "Variant name is required.").max(80),
  attributes: z.record(z.string(), z.string()),
  sellingPrice: z.coerce.number().int().min(0, "Price must be 0 or more."),
  purchaseCost: z.coerce.number().int().min(0).nullable().optional(),
  originalPrice: z.coerce.number().int().min(0).nullable().optional(),
  stockQuantity: z.coerce.number().int().min(0).nullable().optional(),
  sellingUnit: sellingUnitSchema,
  unitsPerPack: z.coerce.number().int().min(1),
  lowStockThreshold: z.coerce.number().int().min(0),
  expiryDate: z
    .iso.date()
    .nullable()
    .optional(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
});

export const createVariantSchema = variantFields.extend({
  attributes: variantFields.shape.attributes.default({}),
  sellingUnit: variantFields.shape.sellingUnit.default("piece"),
  unitsPerPack: variantFields.shape.unitsPerPack.default(1),
  lowStockThreshold: variantFields.shape.lowStockThreshold.default(3),
  isDefault: variantFields.shape.isDefault.default(false),
  isActive: variantFields.shape.isActive.default(true),
});

export const updateVariantSchema = variantFields.extend({
  sellingPrice: variantFields.shape.sellingPrice.nullable(),
}).partial();

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Product name is required.").max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, or hyphens.")
    .optional(),
  sku: z.string().trim().min(2).max(40).optional(),
  categoryId: z.string().uuid("Select a valid category."),
  description: z.string().trim().max(2000).nullable().optional(),
  brand: z.string().trim().max(80).nullable().optional(),
  type: productTypeSchema.default("standard"),
  isFeatured: z.boolean().default(false),
  giftPackingEligible: z.boolean().optional(),
  isBestDeal: z.boolean().default(false),
  isClearance: z.boolean().default(false),
  requiresExpiry: z.boolean().default(false),
  defaultVariant: createVariantSchema.optional(),
});

export const updateProductSchema = createProductSchema
  .omit({ defaultVariant: true })
  .partial();

export const updateProductStatusSchema = z.object({
  action: z.enum(["publish", "unpublish", "archive", "restore"]),
});

export const bulkProductActionSchema = z.object({
  productIds: z.array(z.string().uuid()).min(1).max(100),
  action: z.enum(["publish", "unpublish", "archive", "restore"]),
});

export type ProductStatusAction = z.infer<
  typeof updateProductStatusSchema
>["action"];
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateVariantInput = z.infer<typeof createVariantSchema>;
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>;
