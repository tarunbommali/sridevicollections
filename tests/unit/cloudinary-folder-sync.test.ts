// @vitest-environment node
import { expect, it, vi } from "vitest";
import { syncManagedImageFolders } from "@/features/images/folder-service";

const mocks = vi.hoisted(() => ({ from: vi.fn(), updateMetadata: vi.fn() }));
vi.mock("@/lib/server", () => ({ createServiceRoleClient: () => ({ from: mocks.from }) }));
vi.mock("@/lib/cloudinary/server", () => ({
  cloudinaryAssetRoot: () => "sridevi-collections",
  updateCloudinaryAssetMetadata: mocks.updateMetadata,
}));

it("claims only managed work, retries failures and records confirmed folder metadata", async () => {
  const oldFolder = "sridevi-collections/products/unassigned";
  const target = "sridevi-collections/products/bags";
  const asset = { id: "media-id", asset_id: "cloud-id", cloudinary_public_id: "stable-id",
    display_name: "bag.jpg", asset_folder: oldFolder, desired_folder: target, folder_sync_attempted_at: null as string | null };
  const writes: Record<string, unknown>[] = [];
  const resource = {
    select: () => resource, like: () => resource, or: () => resource, order: () => resource,
    limit: async () => ({ data: [asset], error: null }),
  };
  mocks.from.mockImplementation((relation: string) => relation === "pending_media_folder_sync" ? resource : {
    update(values: Record<string, unknown>) {
      writes.push(values);
      const builder = {
        eq: () => builder, is: () => builder, select: () => builder,
        maybeSingle: async () => {
          asset.folder_sync_attempted_at = values.folder_sync_attempted_at as string;
          return { data: { id: asset.id }, error: null };
        },
        then: (resolve: (value: { error: null }) => void) => resolve({ error: null }),
      };
      return builder;
    },
  });
  mocks.updateMetadata.mockRejectedValueOnce(new Error("temporary provider outage")).mockResolvedValueOnce(undefined);
  expect(await syncManagedImageFolders()).toEqual({ updated: 0, failed: 1 });
  expect(writes[1]).toEqual({ folder_sync_error: "temporary provider outage" });
  expect(await syncManagedImageFolders()).toEqual({ updated: 1, failed: 0 });
  expect(mocks.updateMetadata).toHaveBeenLastCalledWith({
    assetId: "cloud-id", publicId: "stable-id", assetFolder: target, displayName: "bag.jpg",
  });
  expect(writes[3]).toEqual({ asset_folder: target, cloudinary_display_name: "bag.jpg", folder_sync_error: null });
});
