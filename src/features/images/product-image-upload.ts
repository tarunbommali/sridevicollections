import { compressImageForUpload } from "./client-compress";

class ImageRequestError extends Error {
  constructor(message: string, readonly code?: string, readonly status?: number) {
    super(message);
  }
}

export async function requestImageData<T>(url: string, fallback: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new ImageRequestError(result?.error?.message ?? fallback, result?.error?.code, response.status);
  }
  return result.data;
}

export function imageJson(method: "POST" | "PATCH", data: unknown, signal?: AbortSignal): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal };
}

export interface UploadSession {
  sessionId: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  publicId: string;
  uploadUrl: string;
  uploadFields: Record<string, string | number>;
}

interface CloudImage {
  public_id: string;
  asset_id: string;
  secure_url: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
}

export interface UploadedImage {
  sessionId: string;
  cloudinaryPublicId: string;
  assetId: string;
  secureUrl: string;
  format: string;
  width: number;
  height: number;
  fileSizeBytes: number;
}

function sendToCloudinary(session: UploadSession, blob: Blob, signal: AbortSignal, onProgress: (percent: number) => void) {
  const data = new FormData();
  data.append("file", blob);
  data.append("api_key", session.apiKey);
  data.append("signature", session.signature);
  for (const [key, value] of Object.entries(session.uploadFields)) data.append(key, String(value));

  return new Promise<CloudImage>((resolve, reject) => {
    signal.throwIfAborted();
    const xhr = new XMLHttpRequest();
    xhr.open("POST", session.uploadUrl);
    xhr.responseType = "json";
    xhr.timeout = 90_000;
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response?.public_id) resolve(xhr.response);
      else reject(new ImageRequestError("Cloudinary could not upload this image. Try again.", undefined, xhr.status));
    };
    xhr.onerror = () => reject(new ImageRequestError("Connection lost while uploading. Try again.", undefined, 503));
    xhr.ontimeout = () => reject(new ImageRequestError("The upload timed out. Try again.", undefined, 504));
    xhr.onabort = () => reject(signal.reason);
    xhr.send(data);
  });
}

export async function uploadProductImage(
  productId: string | undefined,
  file: File,
  signal: AbortSignal,
  onProgress: (percent: number) => void,
  replaceImageId?: string,
  resume?: { session?: UploadSession; sourceHash: string; onSession: (session: UploadSession) => Promise<void> },
): Promise<UploadedImage> {
  const { blob, mimeType } = await compressImageForUpload(file);
  const sourceHash = resume?.sourceHash ?? await hashImageFile(file);
  signal.throwIfAborted();
  const existingSession = resume?.session;
  const session = existingSession ?? await requestImageData<UploadSession>(
    "/api/v1/admin/images/signature",
    "Failed to create an upload session.",
    imageJson("POST", {
      productId, purpose: productId ? "product_image" : "media_asset",
      originalFilename: file.name, sourceHash, replaceImageId, mimeType, fileSizeBytes: blob.size,
    }, signal),
  );
  if (!existingSession && resume) await resume.onSession(session);
  onProgress(0);
  const cloud = await sendToCloudinary(session, blob, signal, onProgress);
  return {
    sessionId: session.sessionId,
    cloudinaryPublicId: cloud.public_id,
    assetId: cloud.asset_id,
    secureUrl: cloud.secure_url,
    format: cloud.format,
    width: cloud.width,
    height: cloud.height,
    fileSizeBytes: cloud.bytes,
  };
}

export async function hashImageFile(file: File) {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function uploadSessionExpired(error: unknown) {
  return error instanceof ImageRequestError && error.code === "SESSION_EXPIRED";
}

export function isTransientImageError(error: unknown) {
  if (error instanceof TypeError) return true; // Fetch network error.
  if (!(error instanceof ImageRequestError) || error.status === undefined) return false;
  return error.status === 408 || error.status === 429 || (error.status >= 500 && error.code !== "GALLERY_MIGRATION_REQUIRED");
}
