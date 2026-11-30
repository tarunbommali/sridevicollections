import { z } from "zod";
import {
  ALLOWED_IMAGE_FORMATS,
  MAX_IMAGE_DIMENSION,
  MAX_PROCESSED_IMAGE_BYTES,
} from "@/lib/cloudinary/server";

export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const createUploadSignatureSchema = z.object({
  productId: z.string().uuid().optional(),
  purpose: z.enum(["product_image", "payment_qr", "media_asset"]).default("product_image"),
  originalFilename: z.string().min(1).max(255).regex(/^[^/\\\u0000-\u001f\u007f]+$/u).optional(),
  sourceHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  mimeType: z.enum(ALLOWED_MIME_TYPES, {
    message: "Only JPEG, PNG, and WebP images are allowed. SVG is rejected.",
  }),
  fileSizeBytes: z.coerce
    .number()
    .int()
    .positive()
    .max(MAX_PROCESSED_IMAGE_BYTES, "Processed image must be 1 MB or smaller."),
  replaceImageId: z.string().uuid().optional(),
});

export const registerProductImageSchema = z.object({
  sessionId: z.string().uuid(),
  cloudinaryPublicId: z.string().trim().min(3).max(255),
  assetId: z.string().trim().min(3).max(255),
  secureUrl: z.string().url(),
  format: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (value) =>
        (ALLOWED_IMAGE_FORMATS as readonly string[]).includes(value),
      "Unsupported image format.",
    ),
  width: z.coerce.number().int().positive().max(MAX_IMAGE_DIMENSION),
  height: z.coerce.number().int().positive().max(MAX_IMAGE_DIMENSION),
  fileSizeBytes: z.coerce
    .number()
    .int()
    .positive()
    .max(MAX_PROCESSED_IMAGE_BYTES),
  variantId: z.string().uuid().nullable().optional(),
  altText: z.string().trim().max(200).nullable().optional(),
  replaceImageId: z.string().uuid().nullable().optional(),
});

export const updateProductImageSchema = z.object({
  isPrimary: z.boolean().optional(),
  variantId: z.string().uuid().nullable().optional(),
  altText: z.string().trim().max(200).nullable().optional(),
});

export const reorderProductImagesSchema = z.object({
  imageIds: z.array(z.string().uuid()).min(1).max(4),
});
