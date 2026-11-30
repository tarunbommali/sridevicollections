import { compressImageForUpload } from "./client-compress";

class ImageRequestError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

export async function requestImageData<T>(url: string, fallback: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new ImageRequestError(result?.error?.message ?? fallback, result?.error?.code);
  }
  return result.data;
}

export function imageJson(method: "POST" | "PATCH", data: unknown, signal?: AbortSignal): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal };
}

interface UploadSession {
  sessionId: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  publicId: string;
  uploadUrl: string;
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
  data.append("timestamp", String(session.timestamp));
  data.append("signature", session.signature);
  data.append("public_id", session.publicId);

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
      else reject(new Error("Cloudinary could not upload this image. Try again."));
    };
    xhr.onerror = () => reject(new Error("Connection lost while uploading. Try again."));
    xhr.ontimeout = () => reject(new Error("The upload timed out. Try again."));
    xhr.onabort = () => reject(signal.reason);
    xhr.send(data);
  });
}

export async function uploadProductImage(
  productId: string,
  file: File,
  signal: AbortSignal,
  onProgress: (percent: number) => void,
): Promise<UploadedImage> {
  const { blob, mimeType } = await compressImageForUpload(file);
  signal.throwIfAborted();
  const session = await requestImageData<UploadSession>(
    "/api/v1/admin/images/signature",
    "Failed to create an upload session.",
    imageJson("POST", { productId, purpose: "product_image", mimeType, fileSizeBytes: blob.size }, signal),
  );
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

export function uploadSessionExpired(error: unknown) {
  return error instanceof ImageRequestError && error.code === "SESSION_EXPIRED";
}
