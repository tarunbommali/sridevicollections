import { createClient } from "@/lib/server";
import { getCloudinaryConfig, verifyCloudinaryAsset } from "@/lib/cloudinary/server";
import { AppError } from "@/lib/errors/app-error";
import { galleryPageSize, type GalleryMutation, type GalleryPage, type galleryListInput } from "./gallery-contract";
import { validateSessionAssetFolder, validateVerifiedImageAsset } from "./service";
import type { z } from "zod";

function galleryError(error: { code: string; message: string }): never {
  if (["PGRST202", "42883", "42P01"].includes(error.code)) {
    throw new AppError("GALLERY_MIGRATION_REQUIRED", "Apply the Product Gallery database migration before opening the gallery.", 503);
  }
  if (error.code === "P0002") throw new AppError("NOT_FOUND", error.message, 404);
  if (["22023", "23514"].includes(error.code)) throw new AppError("VALIDATION_ERROR", error.message, 400);
  if (error.code === "23503") throw new AppError("CONFLICT", "Unlink the image from all products before deleting it.", 409);
  throw new AppError("DB_ERROR", "Could not update or load the Product Gallery.", 500);
}

export async function listGallery(input: z.infer<typeof galleryListInput>): Promise<GalleryPage> {
  const db = await createClient();
  const { error, data } = await db.rpc("list_media_gallery", {
    p_search: input.search, p_status: input.status, p_category_id: input.categoryId ?? null,
    p_product_id: input.productId ?? null, p_page: input.page, p_page_size: galleryPageSize,
  });
  if (error) galleryError(error);
  return data as unknown as GalleryPage;
}

export async function mutateGallery(input: GalleryMutation, adminId: string) {
  const db = await createClient();
  if (input.action === "rename") {
    const { error } = await db.rpc("rename_media_gallery", { p_names: input.names });
    if (error) galleryError(error);
    return;
  }
  if (input.action === "register") {
    const { data: session, error } = await db.from("image_upload_sessions").select("*")
      .eq("id", input.sessionId).eq("admin_id", adminId).eq("purpose", "media_asset").maybeSingle();
    if (error) galleryError(error);
    if (!session) throw new AppError("NOT_FOUND", "Upload session not found.", 404);
    if (session.status === "pending" && new Date(session.expires_at).getTime() < Date.now()) {
      throw new AppError("SESSION_EXPIRED", "Upload session has expired.", 400);
    }
    const asset = await verifyCloudinaryAsset(session.expected_public_id);
    validateVerifiedImageAsset(asset);
    validateSessionAssetFolder(session, asset);
    const { error: registrationError } = await db.rpc("register_gallery_asset", { p_session_id: input.sessionId, p_asset: asset });
    if (registrationError) galleryError(registrationError);
    return;
  }
  const { error } = await db.rpc("change_media_gallery_links", {
    p_ids: input.ids, p_action: input.action, p_source: "source" in input ? input.source : null,
    p_target: "target" in input ? input.target : null,
  });
  if (error) galleryError(error);
}

export async function downloadGalleryImage(id: string) {
  const db = await createClient();
  const { data, error } = await db.from("media_assets").select("display_name, secure_url").eq("id", id).maybeSingle();
  if (error) galleryError(error);
  if (!data) throw new AppError("NOT_FOUND", "Image not found.", 404);
  const url = new URL(data.secure_url);
  const { cloudName } = getCloudinaryConfig();
  if (url.origin !== "https://res.cloudinary.com" || !url.pathname.startsWith(`/${cloudName}/image/upload/`)) {
    throw new AppError("VALIDATION_ERROR", "This image is unavailable for download.", 400);
  }
  const asset = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!asset.ok || !asset.headers.get("Content-Type")?.startsWith("image/")) {
    throw new AppError("UPSTREAM_ERROR", "Could not download the image.", 502);
  }
  const name = encodeURIComponent(data.display_name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  return new Response(asset.body, { headers: {
    "Content-Type": asset.headers.get("Content-Type")!,
    "Content-Disposition": `attachment; filename*=UTF-8''${name}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
