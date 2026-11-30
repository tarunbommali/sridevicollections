import {
  MAX_PROCESSED_IMAGE_BYTES,
  cloudinaryUploadFields,
  getCloudinaryConfig,
  requireDynamicCloudinaryFolders,
  signCloudinaryParams,
} from "@/lib/cloudinary/server";
import { AppError } from "@/lib/errors/app-error";
import { categoryThumbnailUrlSchema } from "./schemas";
import { validateVerifiedImageAsset } from "@/features/images/service";
import { ALLOWED_MIME_TYPES } from "@/features/images/schemas";

export async function uploadCategoryThumbnail(categorySlug: string, file: File) {
  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
    throw new AppError("INVALID_IMAGE_FORMAT", "Choose a JPEG, PNG, or WebP thumbnail.", 400);
  }
  if (!file.size || file.size > MAX_PROCESSED_IMAGE_BYTES) {
    throw new AppError("IMAGE_TOO_LARGE", "Thumbnail must be between 1 byte and 1 MB after compression.", 400);
  }

  const config = getCloudinaryConfig();
  await requireDynamicCloudinaryFolders(config);
  const { cloudName, apiKey, apiSecret, assetRoot } = config;
  const params = cloudinaryUploadFields(`${assetRoot}/categories`, categorySlug);
  const form = new FormData();
  for (const [key, value] of Object.entries(params)) form.set(key, String(value));
  form.set("api_key", apiKey);
  form.set("signature", signCloudinaryParams(params, apiSecret));
  form.set("file", file);

  const uploadError = new AppError("UPSTREAM_ERROR", "Thumbnail upload failed. Try again.", 502);
  let response: Response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw uploadError;
  }
  if (!response.ok) throw uploadError;

  const asset = await response.json().catch(() => null);
  const url = categoryThumbnailUrlSchema.safeParse(asset?.secure_url);
  if (asset?.public_id !== params.public_id || asset.asset_folder !== params.asset_folder || !url.success ||
      typeof asset.format !== "string" || !Number.isFinite(asset.bytes) ||
      !Number.isFinite(asset.width) || !Number.isFinite(asset.height)) {
    throw uploadError;
  }
  validateVerifiedImageAsset(asset);
  return { publicId: params.public_id, imageUrl: url.data };
}
