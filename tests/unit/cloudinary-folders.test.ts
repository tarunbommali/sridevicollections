// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import {
  cloudinaryAssetRoot, cloudinaryUploadFields, productAssetFolder,
  requireDynamicCloudinaryFolders, updateCloudinaryAssetMetadata,
} from "@/lib/cloudinary/server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("derives the asset folder from the category and creates an independent upload ID", () => {
  const root = cloudinaryAssetRoot("development");
  const folder = productAssetFolder(root, "hair-accessories");
  const fields = cloudinaryUploadFields(folder, "Scrunchie front.jpg");
  expect(fields).toMatchObject({
    asset_folder: "sridevi-collections/development/products/hair-accessories",
    public_id: expect.stringMatching(/^slc_img_[a-f\d]{32}$/),
    display_name: "Scrunchie front.jpg",
    use_asset_folder_as_public_id_prefix: "false",
    overwrite: "false",
  });
  expect(productAssetFolder(root, "bad/slug")).toBe("sridevi-collections/development/products/unassigned");
  expect(cloudinaryUploadFields(`${root}/store/payment`, "store-upi-qr", "authenticated").type).toBe("authenticated");
});

it("requires a verified dynamic folder environment", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ settings: { folder_mode: "fixed" } })));
  await expect(requireDynamicCloudinaryFolders({ cloudName: "fixed-mock", apiKey: "test", apiSecret: "test", assetRoot: "sridevi-collections" }))
    .rejects.toThrow("Dynamic Folder Mode");
});

it("moves and renames by immutable asset ID without sending public ID or delivery changes", async () => {
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "dynamic-mock");
  vi.stubEnv("CLOUDINARY_API_KEY", "test");
  vi.stubEnv("CLOUDINARY_API_SECRET", "test");
  const update = { assetId: "immutable-id", publicId: "original-public-id", assetFolder: "sridevi-collections/products/shared", displayName: "cover.jpg" };
  const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ settings: { folder_mode: "dynamic" } }))
    .mockResolvedValueOnce(Response.json({
      asset_id: update.assetId, public_id: update.publicId, asset_folder: update.assetFolder, display_name: update.displayName,
    }));
  vi.stubGlobal("fetch", fetchMock);
  await updateCloudinaryAssetMetadata(update);
  const [url, init] = fetchMock.mock.calls[1];
  expect(url).toMatch(/\/resources\/immutable-id$/);
  expect(init.method).toBe("PUT");
  expect(Object.fromEntries(init.body)).toEqual({ asset_folder: update.assetFolder, display_name: "cover.jpg" });
});
