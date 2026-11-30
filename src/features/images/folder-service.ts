import { createClient, createServiceRoleClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { cloudinaryAssetRoot, getCloudinaryConfig, updateCloudinaryAssetMetadata, verifyCloudinaryAsset } from "@/lib/cloudinary/server";

const schemaMissing = (code: string) => ["42P01", "PGRST205"].includes(code);
const retryDelayMs = 5 * 60 * 1000;
export const folderPreviewPageSize = 12;

export async function previewLegacyImageFolders(page: number, verify: boolean) {
  const { assetRoot, cloudName } = getCloudinaryConfig();
  const db = await createClient();
  const start = (page - 1) * folderPreviewPageSize;
  const { data, count, error } = await db.from("media_folder_plan")
    .select("id, cloudinary_public_id, secure_url, display_name, category_key", { count: "exact" })
    .is("asset_folder", null).order("id").range(start, start + folderPreviewPageSize - 1);
  if (error) throw new AppError(schemaMissing(error.code) ? "GALLERY_MIGRATION_REQUIRED" : "DB_ERROR",
    schemaMissing(error.code) ? "Apply the Cloudinary folder migration before previewing existing images." : "Could not load the folder preview.",
    schemaMissing(error.code) ? 503 : 500);

  const rows = await Promise.all((data ?? []).map(async (asset) => {
    const result = {
      id: asset.id,
      displayName: asset.display_name,
      publicId: asset.cloudinary_public_id,
      url: asset.secure_url,
      target: `${assetRoot}/products/${asset.category_key}`,
      current: null as string | null,
      delivery: "not_checked" as "not_checked" | "available" | "unavailable",
    };
    if (!verify) return result;

    const [upstream, cdn] = await Promise.allSettled([
      verifyCloudinaryAsset(asset.cloudinary_public_id),
      (async () => {
        const url = new URL(asset.secure_url);
        if (url.origin !== "https://res.cloudinary.com" || !url.pathname.startsWith(`/${cloudName}/image/upload/`)) return null;
        return fetch(url, { method: "HEAD", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8_000) });
      })(),
    ]);
    if (upstream.status === "fulfilled" && upstream.value.publicId === asset.cloudinary_public_id) {
      result.current = upstream.value.assetFolder === "" ? "Root folder" : upstream.value.assetFolder ?? null;
    }
    if (cdn.status === "rejected") result.delivery = "unavailable";
    else if (cdn.value) result.delivery = cdn.value.ok ? "available" : "unavailable";
    return result;
  }));
  return { rows, total: count ?? 0, pageSize: folderPreviewPageSize };
}

export async function syncManagedImageFolders(limit = 4) {
  const db = createServiceRoleClient();
  const now = Date.now();
  const cutoff = new Date(now - retryDelayMs).toISOString();
  const result = { updated: 0, failed: 0 };
  const assetRoot = cloudinaryAssetRoot();
  const { data, error } = await db.from("pending_media_folder_sync")
    .select("*").like("asset_folder", `${assetRoot}/products/%`)
    .or(`folder_sync_attempted_at.is.null,folder_sync_attempted_at.lt.${cutoff}`)
    .order("folder_sync_attempted_at", { nullsFirst: true }).order("id").limit(limit);
  if (error && schemaMissing(error.code)) return result;
  if (error) throw new AppError("DB_ERROR", "Could not load pending folder updates.", 500);
  if (!data?.length) return result;

  for (const asset of data) {
    if (!asset.asset_id || !asset.asset_folder || !asset.desired_folder ||
      !asset.asset_folder.startsWith(`${assetRoot}/products/`) || !asset.desired_folder.startsWith(`${assetRoot}/products/`)) continue;
    const claimedAt = new Date().toISOString();
    let claim = db.from("media_assets").update({ folder_sync_attempted_at: claimedAt }).eq("id", asset.id);
    claim = asset.folder_sync_attempted_at
      ? claim.eq("folder_sync_attempted_at", asset.folder_sync_attempted_at)
      : claim.is("folder_sync_attempted_at", null);
    const { data: claimed, error: claimError } = await claim.select("id").maybeSingle();
    if (claimError) { result.failed += 1; continue; }
    if (!claimed) continue;

    try {
      await updateCloudinaryAssetMetadata({
        assetId: asset.asset_id, publicId: asset.cloudinary_public_id,
        assetFolder: asset.desired_folder, displayName: asset.display_name,
      });
      const { error: saveError } = await db.from("media_assets").update({
        asset_folder: asset.desired_folder, cloudinary_display_name: asset.display_name,
        folder_sync_error: null,
      }).eq("id", asset.id).eq("folder_sync_attempted_at", claimedAt);
      if (saveError) throw new Error("Cloudinary metadata changed, but the confirmation could not be recorded.");
      result.updated += 1;
    } catch (cause) {
      result.failed += 1;
      await db.from("media_assets").update({
        folder_sync_error: cause instanceof Error ? cause.message : "Cloudinary metadata update failed.",
      }).eq("id", asset.id).eq("folder_sync_attempted_at", claimedAt);
    }
  }
  return result;
}
