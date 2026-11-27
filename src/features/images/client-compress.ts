export const MAX_RAW_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_PROCESSED_BYTES = 1 * 1024 * 1024; // 1 MB
export const MAX_DIMENSION_PX = 1200;

const ALLOWED_INPUT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

/**
 * Validates raw file type/size (rejecting SVG, executables, and >20 MB files)
 * and compresses/resizes to <= 1200px, quality 0.8, EXIF-stripped via Canvas.
 */
export async function compressImageForUpload(file: File): Promise<{
  blob: Blob;
  mimeType: "image/jpeg" | "image/webp" | "image/png";
  width: number;
  height: number;
}> {
  if (!ALLOWED_INPUT_TYPES.has(file.type)) {
    throw new Error(
      "Unsupported file type. Only JPEG, PNG, and WebP images are allowed.",
    );
  }
  if (file.size > MAX_RAW_UPLOAD_BYTES) {
    throw new Error("Original image must be 20 MB or smaller.");
  }

  const bitmap = await createImageBitmap(file);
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

  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  const outputType: "image/webp" | "image/jpeg" =
    file.type === "image/png" ? "image/webp" : "image/jpeg";

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, outputType, 0.8),
  );

  if (!blob) {
    throw new Error("Failed to compress image.");
  }
  if (blob.size > MAX_PROCESSED_BYTES) {
    throw new Error("Compressed image exceeds the 1 MB limit.");
  }

  return {
    blob,
    mimeType: outputType,
    width: targetWidth,
    height: targetHeight,
  };
}
