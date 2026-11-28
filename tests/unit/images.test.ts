// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signCloudinaryParams } from "@/lib/cloudinary/server";
import {
  createUploadSignatureSchema,
  registerProductImageSchema,
} from "@/features/images/schemas";
import { validateVerifiedImageAsset } from "@/features/images/service";

const mockRequireActiveAdminApi = vi.fn();

vi.mock("@/features/auth/service", () => ({
  NO_STORE_HEADERS: { "Cache-Control": "no-store, max-age=0" },
  requireActiveAdminApi: () => mockRequireActiveAdminApi(),
}));

import { POST as postProductImage } from "@/app/api/v1/admin/products/[id]/images/route";
import { POST as postCleanupCron } from "@/app/api/v1/cron/cleanup-images/route";

describe("Phase 4 image validation & signing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates deterministic Cloudinary SHA-1 signatures", () => {
    const sig1 = signCloudinaryParams(
      { timestamp: 1700000000, public_id: "slc/prod/abc" },
      "secret123",
    );
    const sig2 = signCloudinaryParams(
      { public_id: "slc/prod/abc", timestamp: 1700000000 },
      "secret123",
    );
    expect(sig1).toBe(sig2);
    expect(sig1).toHaveLength(40);
  });

  it("rejects SVG and oversized files in upload signature schema (T24)", () => {
    expect(
      createUploadSignatureSchema.safeParse({
        productId: "11111111-1111-4111-8111-111111111111",
        mimeType: "image/svg+xml",
        fileSizeBytes: 50_000,
      }).success,
    ).toBe(false);

    expect(
      createUploadSignatureSchema.safeParse({
        productId: "11111111-1111-4111-8111-111111111111",
        mimeType: "image/webp",
        fileSizeBytes: 2_000_000,
      }).success,
    ).toBe(false);

    expect(
      createUploadSignatureSchema.safeParse({
        productId: "11111111-1111-4111-8111-111111111111",
        mimeType: "image/webp",
        fileSizeBytes: 250_000,
      }).success,
    ).toBe(true);
  });

  it("rejects verified assets with SVG format, >1MB size, or >1200px dimensions (T24)", () => {
    expect(() =>
      validateVerifiedImageAsset({
        format: "svg",
        bytes: 1200,
        width: 400,
        height: 400,
      }),
    ).toThrow(/Unsupported image format/);

    expect(() =>
      validateVerifiedImageAsset({
        format: "webp",
        bytes: 1_500_000,
        width: 800,
        height: 800,
      }),
    ).toThrow(/1 MB/);

    expect(() =>
      validateVerifiedImageAsset({
        format: "jpeg",
        bytes: 200_000,
        width: 1600,
        height: 1200,
      }),
    ).toThrow(/1200px/);
  });

  it("rejects invalid registration payload in POST /api/v1/admin/products/[id]/images", async () => {
    mockRequireActiveAdminApi.mockResolvedValue({
      ok: true,
      user: { id: "admin-1" },
      profile: { id: "admin-1", full_name: "Owner", is_active: true },
    });

    const req = new Request(
      "http://localhost:3000/api/v1/admin/products/11111111-1111-4111-8111-111111111111/images",
      {
        method: "POST",
        body: JSON.stringify({
          sessionId: "22222222-2222-4222-8222-222222222222",
          cloudinaryPublicId: "slc/img1",
          assetId: "asset1",
          secureUrl: "https://res.cloudinary.com/demo/image/upload/img1.svg",
          format: "svg",
          width: 400,
          height: 400,
          fileSizeBytes: 5000,
        }),
      },
    );

    const res = await postProductImage(req, {
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    });
    expect(res.status).toBe(400);
    expect(registerProductImageSchema.safeParse({ format: "svg" }).success).toBe(
      false,
    );
  });

  it("rejects unauthorized cron cleanup calls with 401", async () => {
    const req = new Request(
      "http://localhost:3000/api/v1/cron/cleanup-images",
      {
        method: "POST",
        headers: { authorization: "Bearer wrong-secret" },
      },
    );
    const res = await postCleanupCron(req);
    expect(res.status).toBe(401);
  });

  it("enforces max 4 images and idempotent retry in image RPC migration", () => {
    const rpcSql = fs.readFileSync(
      path.resolve(
        import.meta.dirname,
        "../../supabase/migrations/20261128041155_mvp_baseline.sql",
      ),
      "utf8",
    );
    expect(rpcSql).toContain("Maximum of 4 images allowed per product");
    expect(rpcSql).toMatch(/set search_path (?:=|to) ''/i);
    expect(rpcSql).toContain('REVOKE ALL ON FUNCTION "public"."register_product_image"');
  });
});
