import { z } from "zod";
import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";

export const mergeDraftSchema = z
  .object({
    targetProductId: z.string().uuid("Select a valid target product."),
    targetVariantId: z.string().uuid("Select a valid target variant."),
    fields: z.object({
      name: z.string().trim().min(2).max(120).optional(),
      description: z.string().trim().max(2000).nullable().optional(),
      brand: z.string().trim().max(80).nullable().optional(),
      categoryId: z.string().uuid().optional(),
      originalPrice: z.number().int().min(0).nullable().optional(),
      sellingPrice: z.number().int().min(0).nullable().optional(),
      purchaseCost: z.number().int().min(0).nullable().optional(),
    }),
    includeSourceImages: z.boolean().default(false),
  })
  .refine(
    (data) =>
      data.fields.originalPrice === undefined ||
      data.fields.originalPrice === null ||
      data.fields.sellingPrice === undefined ||
      data.fields.sellingPrice === null ||
      data.fields.sellingPrice <= data.fields.originalPrice,
    {
      message: "Selling price cannot exceed original price.",
      path: ["fields", "sellingPrice"],
    },
  );

export const convertDraftToVariantSchema = z.object({
  parentProductId: z.string().uuid("Select a valid parent product."),
  variantName: z.string().trim().min(1, "Variant name is required.").max(80),
  attributes: z.record(z.string(), z.string()).default({}),
});

export async function mergeDraftProduct(
  sourceId: string,
  input: z.infer<typeof mergeDraftSchema>,
) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("merge_draft_product", {
    p_source_id: sourceId,
    p_target_id: input.targetProductId,
    p_target_variant_id: input.targetVariantId,
    p_fields: input.fields,
    p_include_source_images: input.includeSourceImages,
  });

  if (error) {
    if (error.code === "42501") {
      throw new AppError("FORBIDDEN", "An active administrator is required.", 403);
    }
    if (error.code === "P0001") {
      throw new AppError("VALIDATION_ERROR", error.message, 400);
    }
    throw new AppError("DB_ERROR", error.message || "Failed to merge draft product.", 500);
  }

  return data as {
    sourceId: string;
    targetId: string;
    targetSku: string;
    targetVariantId: string;
  };
}

export async function convertDraftToVariant(
  sourceId: string,
  input: z.infer<typeof convertDraftToVariantSchema>,
) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("convert_draft_to_variant", {
    p_source_id: sourceId,
    p_parent_id: input.parentProductId,
    p_variant_name: input.variantName,
    p_attributes: input.attributes,
  });

  if (error) {
    if (error.code === "42501") {
      throw new AppError("FORBIDDEN", "An active administrator is required.", 403);
    }
    if (error.code === "P0001") {
      throw new AppError("VALIDATION_ERROR", error.message, 400);
    }
    throw new AppError("DB_ERROR", error.message || "Failed to convert draft to variant.", 500);
  }

  return data as {
    sourceId: string;
    parentId: string;
    parentSku: string;
    variantId: string;
    variantSku: string;
  };
}
