// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { revalidateTag } from "next/cache";
import {
  resolveStatusTransition,
  validatePublishEligibility,
} from "@/features/products/service";
import {
  createProductSchema,
  createVariantSchema,
} from "@/features/products/schemas";
import { createCategorySchema } from "@/features/categories/schemas";

const mockRequireActiveAdminApi = vi.fn();
const mockCreateAdminProduct = vi.fn();

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

vi.mock("@/features/auth/service", () => ({
  NO_STORE_HEADERS: { "Cache-Control": "no-store, max-age=0" },
  requireActiveAdminApi: () => mockRequireActiveAdminApi(),
}));

vi.mock("@/features/products/service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/products/service")>();
  return {
    ...actual,
    createAdminProduct: (...args: unknown[]) => mockCreateAdminProduct(...args),
  };
});

import { POST as postProduct } from "@/app/api/v1/admin/products/route";

describe("Phase 3 catalogue business rules", () => {
  it("rejects publishing a product with unknown (null) stock (T05 / BR02)", () => {
    const result = validatePublishEligibility(
      { status: "draft", requires_expiry: false },
      [
        {
          name: "Default",
          is_active: true,
          stock_quantity: null,
          selling_price: 100,
          expiry_date: null,
        },
      ],
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain("unknown stock");
    }
  });

  it("rejects publishing when requires_expiry is true and expiry_date is missing", () => {
    const result = validatePublishEligibility(
      { status: "draft", requires_expiry: true },
      [
        {
          name: "50ml",
          is_active: true,
          stock_quantity: 5,
          selling_price: 100,
          expiry_date: null,
        },
      ],
    );
    expect(result.ok).toBe(false);
  });

  it("allows publishing when active variant has verified stock >= 0", () => {
    const result = validatePublishEligibility(
      { status: "draft", requires_expiry: false },
      [
        {
          name: "Default",
          is_active: true,
          stock_quantity: 0,
          selling_price: 100,
          expiry_date: null,
        },
      ],
    );
    expect(result).toEqual({ ok: true });
  });

  it("archives and restores to draft cleanly (BR05 / T41)", () => {
    const archived = resolveStatusTransition("archive", "2026-11-26T10:00:00Z");
    expect(archived).toEqual({
      status: "archived",
      archived_at: "2026-11-26T10:00:00Z",
    });

    const restored = resolveStatusTransition("restore", "2026-11-26T10:05:00Z");
    expect(restored).toEqual({
      status: "draft",
      published_at: null,
      archived_at: null,
    });
  });

  it("validates category, product, and variant schemas", () => {
    expect(
      createCategorySchema.safeParse({ name: "Jewellery", displayOrder: 1 })
        .success,
    ).toBe(true);
    expect(
      createVariantSchema.safeParse({
        name: "Gold Plated",
        sellingPrice: 120,
        stockQuantity: null,
      }).success,
    ).toBe(true);
    expect(
      createProductSchema.safeParse({
        name: "Bangles Set",
        categoryId: "not-a-uuid",
      }).success,
    ).toBe(false);
  });
});

describe("Phase 3 /api/v1/admin/products route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when guest calls POST /api/v1/admin/products", async () => {
    mockRequireActiveAdminApi.mockResolvedValue({
      ok: false,
      response: new Response(
        JSON.stringify({
          success: false,
          error: { code: "UNAUTHENTICATED", message: "Authentication required." },
        }),
        { status: 401 },
      ),
    });

    const req = new Request("http://localhost:3000/api/v1/admin/products", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const res = await postProduct(req);
    expect(res.status).toBe(401);
  });

  it("returns 400 on invalid product payload for active admin", async () => {
    mockRequireActiveAdminApi.mockResolvedValue({
      ok: true,
      user: { id: "admin-1" },
      profile: { id: "admin-1", full_name: "Owner", is_active: true },
    });

    const req = new Request("http://localhost:3000/api/v1/admin/products", {
      method: "POST",
      body: JSON.stringify({ name: "A", categoryId: "bad" }),
    });
    const res = await postProduct(req);
    expect(res.status).toBe(400);
  });

  it("returns 201 on valid product payload for active admin", async () => {
    mockRequireActiveAdminApi.mockResolvedValue({
      ok: true,
      user: { id: "admin-1" },
      profile: { id: "admin-1", full_name: "Owner", is_active: true },
    });
    mockCreateAdminProduct.mockResolvedValue({
      id: "prod-1",
      name: "Silk Scrunchie",
      sku: "SLC-12345678",
      status: "draft",
      variants: [],
    });

    const req = new Request("http://localhost:3000/api/v1/admin/products", {
      method: "POST",
      body: JSON.stringify({
        name: "Silk Scrunchie",
        categoryId: "11111111-1111-4111-8111-111111111111",
      }),
    });
    const res = await postProduct(req);
    const json = await res.json();
    expect(res.status).toBe(201);
    expect(revalidateTag).toHaveBeenCalledWith("public-catalogue", { expire: 0 });
    expect(json.success).toBe(true);
    expect(json.data.product.status).toBe("draft");
  });
});
