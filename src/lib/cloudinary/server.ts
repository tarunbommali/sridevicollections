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
    assetRoot: cloudinaryAssetRoot(env.CLOUDINARY_ASSET_ENV),
  };
}

export function cloudinaryAssetRoot(environment = parseServerEnv().CLOUDINARY_ASSET_ENV ??
  (process.env.VERCEL_ENV === "preview" ? "staging" : process.env.NODE_ENV === "development" ? "development" : undefined)) {
  return `sridevi-collections${environment ? `/${environment}` : ""}`;
}

interface VerifiedCloudinaryAsset {
  publicId: string;
  assetId: string;
  secureUrl: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
  assetFolder?: string;
  displayName?: string;
}

function cloudinaryAuthorization(config: Pick<ReturnType<typeof getCloudinaryConfig>, "apiKey" | "apiSecret">) {
  return { Authorization: `Basic ${Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString("base64")}` };
}

const verifiedFolderModes = new Map<string, number>();

export async function requireDynamicCloudinaryFolders(config = getCloudinaryConfig()) {
  if ((verifiedFolderModes.get(config.cloudName) ?? 0) > Date.now()) return;
  const response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/config?settings=true`, {
    headers: cloudinaryAuthorization(config), cache: "no-store", signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!response?.ok) throw new AppError("UPSTREAM_ERROR", "Cloudinary folder mode could not be verified.", 502);
  const configData = await response.json() as { folder_mode?: string; settings?: { folder_mode?: string } };
  if ((configData.settings?.folder_mode ?? configData.folder_mode) !== "dynamic") {
    throw new AppError("CONFIG_ERROR", "Cloudinary Dynamic Folder Mode is required for new uploads.", 502);
  }
  verifiedFolderModes.set(config.cloudName, Date.now() + 60 * 60 * 1000);
}

export function productAssetFolder(root: string, categorySlug?: string | null) {
  return `${root}/products/${categorySlug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(categorySlug) ? categorySlug : "unassigned"}`;
}

export function cloudinaryUploadFields(folder: string, displayName?: string, delivery: "upload" | "authenticated" = "upload") {
  return {
    public_id: `slc_img_${crypto.randomUUID().replaceAll("-", "")}`,
    timestamp: Math.floor(Date.now() / 1000),
    asset_folder: folder,
    use_asset_folder_as_public_id_prefix: "false",
    overwrite: "false",
    allowed_formats: ALLOWED_IMAGE_FORMATS.join(","),
    ...(displayName ? { display_name: displayName.slice(0, 255) } : {}),
    ...(delivery === "authenticated" ? { type: "authenticated" } : {}),
  };
}

export async function updateCloudinaryAssetMetadata(input: {
  assetId: string; publicId: string; assetFolder: string; displayName: string;
}) {
  const config = getCloudinaryConfig();
  await requireDynamicCloudinaryFolders(config);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/resources/${encodeURIComponent(input.assetId)}`, {
    method: "PUT",
    headers: cloudinaryAuthorization(config),
    body: new URLSearchParams({ asset_folder: input.assetFolder, display_name: input.displayName }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new AppError("UPSTREAM_ERROR", `Cloudinary metadata update failed with HTTP ${res.status}.`, 502);
  const asset = await res.json() as { asset_id?: string; public_id?: string; asset_folder?: string; display_name?: string };
  if (asset.asset_id !== input.assetId || asset.public_id !== input.publicId ||
      asset.asset_folder !== input.assetFolder || asset.display_name !== input.displayName) {
    throw new AppError("UPSTREAM_ERROR", "Cloudinary did not confirm the expected image metadata.", 502);
  }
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
      signal: AbortSignal.timeout(10_000),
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
    asset_folder?: string;
    display_name?: string;
  };

  return {
    publicId: data.public_id,
    assetId: data.asset_id,
    secureUrl: data.secure_url,
    format: data.format.toLowerCase(),
    width: data.width,
    height: data.height,
    bytes: data.bytes,
    assetFolder: data.asset_folder,
    displayName: data.display_name,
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
