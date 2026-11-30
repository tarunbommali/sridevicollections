import { createClient, createServiceRoleClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import {
  ALLOWED_IMAGE_FORMATS,
  MAX_IMAGE_DIMENSION,
  MAX_PROCESSED_IMAGE_BYTES,
  cloudinaryUploadFields,
  destroyCloudinaryAsset,
  getCloudinaryConfig,
  productAssetFolder,
  requireDynamicCloudinaryFolders,
  signCloudinaryParams,
  verifyCloudinaryAsset,
} from "@/lib/cloudinary/server";
import type { Database } from "@/types/database.types";

export type ProductImageRow =
  Database["public"]["Tables"]["product_images"]["Row"];

const MAX_PRODUCT_IMAGES = 4;

/**
 * Validates that an image payload meets format, size, and dimension constraints (T24).
 */
export function validateVerifiedImageAsset(asset: {
  format: string;
  bytes: number;
  width: number;
  height: number;
}): void {
  const normalizedFormat = asset.format.toLowerCase();
  if (!(ALLOWED_IMAGE_FORMATS as readonly string[]).includes(normalizedFormat)) {
    throw new AppError(
      "INVALID_IMAGE_FORMAT",
      `Unsupported image format "${asset.format}". Only JPEG, PNG, and WebP are allowed.`,
      400,
    );
  }
  if (asset.bytes <= 0 || asset.bytes > MAX_PROCESSED_IMAGE_BYTES) {
    throw new AppError(
      "IMAGE_TOO_LARGE",
      "Processed image exceeds the 1 MB limit.",
      400,
    );
  }
  if (
    asset.width <= 0 ||
    asset.height <= 0 ||
    asset.width > MAX_IMAGE_DIMENSION ||
    asset.height > MAX_IMAGE_DIMENSION
  ) {
    throw new AppError(
      "INVALID_IMAGE_DIMENSIONS",
      `Image dimensions must be between 1 and ${MAX_IMAGE_DIMENSION}px.`,
      400,
    );
  }
}

export async function listProductImages(
  productId: string,
): Promise<ProductImageRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_images")
    .select("*")
    .eq("product_id", productId)
    .order("display_order", { ascending: true });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load product images.", 500);
  }
  return data ?? [];
}

export async function createSignedUploadSession(params: {
  adminId: string;
  productId?: string;
  purpose: "product_image" | "payment_qr" | "media_asset";
  originalFilename?: string;
  sourceHash?: string;
  replaceImageId?: string;
}) {
  const cloudinary = getCloudinaryConfig();
  const { cloudName, apiKey, apiSecret, assetRoot } = cloudinary;
  const supabase = await createClient();

  if (params.purpose === "product_image") {
    if (!params.productId) {
      throw new AppError(
        "VALIDATION_ERROR",
        "productId is required for product image uploads.",
        400,
      );
    }

    if (!params.replaceImageId) {
      const { count, error: countError } = await supabase
        .from("product_images")
        .select("id", { count: "exact", head: true })
        .eq("product_id", params.productId);

      if (countError) {
        throw new AppError("DB_ERROR", "Failed to check image count.", 500);
      }
      if ((count ?? 0) >= MAX_PRODUCT_IMAGES) {
        throw new AppError(
          "IMAGE_LIMIT_REACHED",
          "Maximum of 4 images allowed per product.",
          400,
        );
      }
    }
  }
  if (params.purpose === "media_asset" && (params.productId || params.replaceImageId)) {
    throw new AppError("VALIDATION_ERROR", "Standalone gallery uploads cannot use a product or replacement ID.", 400);
  }
  if (params.purpose !== "payment_qr" && params.sourceHash) {
    const { data: duplicate, error } = await supabase.from("media_assets").select("display_name")
      .eq("source_sha256", params.sourceHash).limit(1).maybeSingle();
    if (error && (params.purpose === "media_asset" || !["42P01", "PGRST205"].includes(error.code))) {
      throw new AppError("DB_ERROR", "Could not check for duplicate gallery images.", 500);
    }
    if (duplicate) throw new AppError("CONFLICT", `This file is already in Product Gallery as ${duplicate.display_name}. Link the saved image to reuse it.`, 409);
  }

  let categorySlug: string | undefined;
  if (params.purpose === "product_image" && params.productId) {
    const product = await supabase.from("products").select("categories(slug)").eq("id", params.productId).maybeSingle();
    if (product.error) throw new AppError("DB_ERROR", "Could not load the product category.", 500);
    if (!product.data) throw new AppError("NOT_FOUND", "Product not found.", 404);
    const category = product.data.categories;
    categorySlug = Array.isArray(category) ? category[0]?.slug : category?.slug;
  }
  await requireDynamicCloudinaryFolders(cloudinary);
  const isQr = params.purpose === "payment_qr";
  const folder = isQr ? `${assetRoot}/store/payment` : productAssetFolder(assetRoot, categorySlug);
  const uploadFields = cloudinaryUploadFields(folder, isQr ? "store-upi-qr" : params.originalFilename,
    isQr ? "authenticated" : "upload");
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  const details = {
      product_id: params.productId ?? null,
      admin_id: params.adminId,
      expected_public_id: uploadFields.public_id,
      purpose: params.purpose,
      status: "pending" as const,
      expires_at: expiresAt,
  };
  const original = {
    ...(params.originalFilename && { original_filename: params.originalFilename }),
    ...(params.sourceHash && { source_sha256: params.sourceHash }),
  };
  const insert = (row: Database["public"]["Tables"]["image_upload_sessions"]["Insert"]) =>
    supabase.from("image_upload_sessions").insert(row).select("*").single();
  let result = await insert({ ...details, ...original, expected_asset_folder: folder });
  if (result.error && ["PGRST204", "42703"].includes(result.error.code) && result.error.message.includes("expected_asset_folder")) {
    result = await insert({ ...details, ...original });
  }
  if (params.purpose !== "media_asset" && result.error &&
    ["PGRST204", "42703"].includes(result.error.code) && /original_filename|source_sha256/.test(result.error.message)) {
    result = await insert(details);
  }
  const { data: session, error: sessionError } = result;

  if (sessionError || !session) {
    throw new AppError(
      "DB_ERROR",
      "Failed to create upload session.",
      500,
    );
  }

  return {
    sessionId: session.id,
    cloudName,
    apiKey,
    timestamp: uploadFields.timestamp,
    signature: signCloudinaryParams(uploadFields, apiSecret),
    publicId: uploadFields.public_id,
    uploadFields,
    deliveryType:
      params.purpose === "payment_qr" ? "authenticated" : "upload",
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/${params.purpose === "payment_qr" ? "authenticated" : "upload"}`,
  };
}

export async function registerProductImage(params: {
  productId: string;
  adminId: string;
  sessionId: string;
  cloudinaryPublicId: string;
  assetId: string;
  secureUrl: string;
  format: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  variantId?: string | null;
  altText?: string | null;
  replaceImageId?: string | null;
}): Promise<ProductImageRow> {
  const supabase = await createClient();

  const { data: session, error: sessionError } = await supabase
    .from("image_upload_sessions")
    .select("*")
    .eq("id", params.sessionId)
    .eq("admin_id", params.adminId)
    .maybeSingle();

  if (sessionError || !session) {
    throw new AppError("NOT_FOUND", "Upload session not found.", 404);
  }
  if (session.expected_public_id !== params.cloudinaryPublicId) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Uploaded public_id does not match the signed upload session.",
      400,
    );
  }
  if (session.product_id !== params.productId || session.purpose !== "product_image") {
    throw new AppError(
      "VALIDATION_ERROR",
      "Upload session does not belong to this product.",
      400,
    );
  }
  if (
    session.status === "pending" &&
    new Date(session.expires_at).getTime() < Date.now()
  ) {
    throw new AppError("SESSION_EXPIRED", "Upload session has expired.", 400);
  }

  // Verify asset directly with Cloudinary when configured
  const verified = await verifyCloudinaryAsset(params.cloudinaryPublicId);
  if (verified.assetId !== params.assetId) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Asset ID mismatch during verification.",
      400,
    );
  }
  validateVerifiedImageAsset(verified);
  validateSessionAssetFolder(session, verified);

  const { data, error } = await supabase.rpc("register_product_image", {
    p_product_id: params.productId,
    p_session_id: params.sessionId,
    p_variant_id: params.variantId ?? null,
    p_cloudinary_public_id: verified.publicId,
    p_asset_id: verified.assetId,
    p_secure_url: verified.secureUrl,
    p_alt_text: params.altText ?? null,
    p_width: verified.width,
    p_height: verified.height,
    p_file_size_bytes: verified.bytes,
    p_format: verified.format,
    p_replace_image_id: params.replaceImageId ?? null,
  });

  if (error || !data) {
    if (error?.message.includes("Maximum of 4 images")) {
      throw new AppError(
        "IMAGE_LIMIT_REACHED",
        "Maximum of 4 images allowed per product.",
        400,
      );
    }
    if (error?.code === "23505") {
      throw new AppError(
        "CONFLICT",
        "Image public_id belongs to another product.",
        409,
      );
    }
    throw new AppError("DB_ERROR", "Failed to register product image.", 500);
  }

  return data;
}

export function validateSessionAssetFolder(
  session: { status: string; expected_asset_folder?: string | null },
  asset: { assetFolder?: string },
) {
  // A completed upload can already have been organized by the reconciliation worker.
  if (session.status === "pending" && session.expected_asset_folder && asset.assetFolder !== session.expected_asset_folder) {
    throw new AppError("VALIDATION_ERROR", "Uploaded image folder does not match the signed session.", 400);
  }
}

export async function updateProductImage(
  imageId: string,
  input: {
    isPrimary?: boolean;
    variantId?: string | null;
    altText?: string | null;
  },
): Promise<ProductImageRow> {
  const supabase = await createClient();
  const patch: Record<string, unknown> = {};
  if (input.isPrimary !== undefined) patch.is_primary = input.isPrimary;
  if (input.variantId !== undefined) patch.variant_id = input.variantId;
  if (input.altText !== undefined) patch.alt_text = input.altText;

  const { data, error } = await supabase.rpc("update_product_image", {
    p_image_id: imageId,
    p_patch: patch as Database["public"]["Functions"]["update_product_image"]["Args"]["p_patch"],
  });

  if (error) {
    if (error.code === "P0002") {
      throw new AppError("NOT_FOUND", "Image not found.", 404);
    }
    throw new AppError("DB_ERROR", "Failed to update image.", 500);
  }
  if (!data) {
    throw new AppError("NOT_FOUND", "Image not found.", 404);
  }
  return data;
}

export async function deleteProductImage(imageId: string): Promise<void> {
  const supabase = await createClient();
  const { data: current, error: fetchError } = await supabase
    .from("product_images")
    .select("*")
    .eq("id", imageId)
    .maybeSingle();

  if (fetchError) {
    throw new AppError("DB_ERROR", "Failed to load image.", 500);
  }
  if (!current) {
    throw new AppError("NOT_FOUND", "Image not found.", 404);
  }
  if (current.media_asset_id) {
    const { error } = await supabase.rpc("change_media_gallery_links", {
      p_ids: [current.media_asset_id], p_action: "unlink", p_source: current.product_id, p_target: null,
    });
    if (error) throw new AppError("DB_ERROR", "Failed to unlink the image.", 500);
    return;
  }

  const { error: deleteError } = await supabase
    .from("product_images")
    .delete()
    .eq("id", imageId);

  if (deleteError) {
    throw new AppError("DB_ERROR", "Failed to delete image.", 500);
  }

  await supabase.from("image_cleanup_jobs").insert({
    public_id: current.cloudinary_public_id,
    asset_id: current.asset_id,
    delivery_type: "upload",
    status: "pending",
  });

  if (current.is_primary) {
    const { data: nextImage } = await supabase
      .from("product_images")
      .select("id")
      .eq("product_id", current.product_id)
      .order("display_order", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (nextImage) {
      await supabase
        .from("product_images")
        .update({ is_primary: true })
        .eq("id", nextImage.id);
    }
  }
}

export async function reorderProductImages(
  productId: string,
  imageIds: string[],
): Promise<ProductImageRow[]> {
  const supabase = await createClient();
  for (let index = 0; index < imageIds.length; index++) {
    const { error } = await supabase
      .from("product_images")
      .update({ display_order: index })
      .eq("id", imageIds[index])
      .eq("product_id", productId);

    if (error) {
      throw new AppError("DB_ERROR", "Failed to reorder images.", 500);
    }
  }
  return listProductImages(productId);
}

/**
 * Processes pending Cloudinary cleanup jobs with exponential backoff (max 5 attempts).
 */
export async function runImageCleanupBatch(limit = 20): Promise<{
  processed: number;
  completed: number;
  failed: number;
}> {
  const supabase = createServiceRoleClient();
  const nowIso = new Date().toISOString();

  const { data: jobs, error } = await supabase
    .from("image_cleanup_jobs")
    .select("*")
    .eq("status", "pending")
    .lte("next_retry_at", nowIso)
    .lt("attempts", 5)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new AppError("DB_ERROR", "Failed to query cleanup jobs.", 500);
  }

  let completed = 0;
  let failed = 0;

  for (const job of jobs ?? []) {
    try {
      if (job.delivery_type !== "authenticated") {
        const { data: asset, error: lookupError } = await supabase.from("media_assets")
          .select("cloudinary_public_id").eq("cloudinary_public_id", job.public_id).maybeSingle();
        if (lookupError && !["42P01", "PGRST205"].includes(lookupError.code)) throw lookupError;
        if (asset) {
          await supabase.from("image_cleanup_jobs").update({ status: "completed" }).eq("id", job.id);
          completed += 1;
          continue;
        }
      }
      await destroyCloudinaryAsset(
        job.public_id,
        job.delivery_type === "authenticated" ? "authenticated" : "upload",
      );
      await supabase
        .from("image_cleanup_jobs")
        .update({ status: "completed", attempts: job.attempts + 1 })
        .eq("id", job.id);
      completed += 1;
    } catch (err) {
      const nextAttempts = job.attempts + 1;
      const isTerminal = nextAttempts >= 5;
      const backoffMinutes = Math.pow(2, nextAttempts) * 5;
      await supabase
        .from("image_cleanup_jobs")
        .update({
          status: isTerminal ? "failed" : "pending",
          attempts: nextAttempts,
          last_error: err instanceof Error ? err.message : "Cleanup failed",
          next_retry_at: new Date(
            Date.now() + backoffMinutes * 60 * 1000,
          ).toISOString(),
        })
        .eq("id", job.id);
      failed += 1;
    }
  }

  return {
    processed: (jobs ?? []).length,
    completed,
    failed,
  };
}
