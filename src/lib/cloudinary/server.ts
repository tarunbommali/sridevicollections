import crypto from "node:crypto";
import { parseServerEnv } from "@/config/env";
import { AppError } from "@/lib/errors/app-error";

export const ALLOWED_IMAGE_FORMATS = ["jpg", "jpeg", "png", "webp"] as const;
export const MAX_PROCESSED_IMAGE_BYTES = 1_048_576; // 1 MB
export const MAX_IMAGE_DIMENSION = 1200;

/**
 * Generates a Cloudinary SHA-1 signature from sorted upload parameters.
 */
export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string,
): string {
  const toSign = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== "")
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return crypto
    .createHash("sha1")
    .update(`${toSign}${apiSecret}`)
    .digest("hex");
}

export function getCloudinaryConfig() {
  const env = parseServerEnv();
  if (
    !env.CLOUDINARY_CLOUD_NAME ||
    !env.CLOUDINARY_API_KEY ||
    !env.CLOUDINARY_API_SECRET
  ) {
    throw new AppError(
      "CONFIG_ERROR",
      "Cloudinary credentials are not configured.",
      502,
    );
  }
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
  };
}

export interface VerifiedCloudinaryAsset {
  publicId: string;
  assetId: string;
  secureUrl: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
}

/**
 * Verifies an uploaded asset directly with Cloudinary's Admin Resource API.
 */
export async function verifyCloudinaryAsset(
  publicId: string,
  deliveryType: "upload" | "authenticated" = "upload",
): Promise<VerifiedCloudinaryAsset> {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");
  const encodedId = publicId
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/resources/image/${deliveryType}/${encodedId}`,
    {
      headers: { Authorization: `Basic ${auth}` },
      cache: "no-store",
    },
  );

  if (!res.ok) {
    throw new AppError(
      "UPSTREAM_ERROR",
      "Uploaded image could not be verified with Cloudinary.",
      502,
    );
  }

  const data = (await res.json()) as {
    public_id: string;
    asset_id: string;
    secure_url: string;
    format: string;
    width: number;
    height: number;
    bytes: number;
  };

  return {
    publicId: data.public_id,
    assetId: data.asset_id,
    secureUrl: data.secure_url,
    format: data.format.toLowerCase(),
    width: data.width,
    height: data.height,
    bytes: data.bytes,
  };
}

/**
 * Deletes an orphaned or replaced asset from Cloudinary.
 */
export async function destroyCloudinaryAsset(
  publicId: string,
  deliveryType: "upload" | "authenticated" = "upload",
): Promise<void> {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    { public_id: publicId, timestamp, type: deliveryType },
    apiSecret,
  );

  const form = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: apiKey,
    signature,
    type: deliveryType,
  });

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
    {
      method: "POST",
      body: form,
    },
  );

  if (!res.ok) {
    throw new AppError(
      "UPSTREAM_ERROR",
      `Cloudinary destroy failed with HTTP ${res.status}`,
      502,
    );
  }
}
