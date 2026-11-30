export const MAX_RAW_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB
const MAX_PROCESSED_BYTES = 1 * 1024 * 1024; // 1 MB
const MAX_DIMENSION_PX = 1200;

export const IMAGE_UPLOAD_ACCEPT = "image/jpeg,image/png,image/webp";
const ALLOWED_INPUT_TYPES = new Set(IMAGE_UPLOAD_ACCEPT.split(","));

type UploadMime = "image/jpeg" | "image/png" | "image/webp";

function encode(canvas: HTMLCanvasElement, type: UploadMime, quality?: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

export function validateImageUpload(file: File) {
  if (!ALLOWED_INPUT_TYPES.has(file.type)) {
    throw new Error(
      "Unsupported file type. Only JPEG, PNG, and WebP images are allowed.",
    );
  }
  if (file.size > MAX_RAW_UPLOAD_BYTES) {
    throw new Error("Original image must be 20 MB or smaller.");
  }
  if (file.size === 0) throw new Error("The image file is empty.");
}

export async function compressImageForUpload(file: File): Promise<{
  blob: Blob;
  mimeType: UploadMime;
  width: number;
  height: number;
}> {
  validateImageUpload(file);
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Could not open this image. Try exporting it again as JPEG, PNG, or WebP.");
  });
  const scale = Math.min(
    1,
    MAX_DIMENSION_PX / Math.max(bitmap.width, bitmap.height),
  );
  const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas 2D context unavailable.");
  }

  try {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  } finally {
    bitmap.close();
  }

  const dimensions = { width: targetWidth, height: targetHeight };
  // Keep sharp edges and transparency lossless when the PNG fits the upload budget.
  const png = await encode(canvas, "image/png");
  const lossless = png?.type === "image/png" && png.size <= MAX_PROCESSED_BYTES
    ? { ...dimensions, blob: png, mimeType: "image/png" as const }
    : null;
  if (lossless && (file.type === "image/png" || lossless.blob.size <= file.size)) {
    return lossless;
  }

  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
  for (const quality of [0.95, 0.9, 0.85, 0.8]) {
    const blob = await encode(canvas, type, quality);
    if (!blob || blob.type !== type) break;
    if (blob.size <= MAX_PROCESSED_BYTES) {
      if (lossless && lossless.blob.size <= blob.size) return lossless;
      return { ...dimensions, blob, mimeType: type };
    }
  }
  // Browsers without a WebP encoder can still produce a valid transparent PNG.
  if (lossless) return lossless;
  throw new Error("Could not fit this photo within 1 MB. Try cropping it before uploading.");
}
