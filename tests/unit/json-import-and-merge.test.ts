// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  parseAndValidateJsonProducts,
  previewJsonProducts,
} from "@/features/imports/json-import";
import { validatePublishEligibility } from "@/features/products/service";
import { POST as postJsonImport } from "@/app/api/v1/admin/import/json/route";
import { POST as postMerge } from "@/app/api/v1/admin/products/[id]/merge/route";
import { POST as postConvertVariant } from "@/app/api/v1/admin/products/[id]/convert-variant/route";

const { authorize, from, rpc } = vi.hoisted(() => ({
  authorize: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

vi.mock("@/features/auth/service", () => ({
  NO_STORE_HEADERS: { "Cache-Control": "no-store" },
  requireActiveAdminApi: authorize,
}));

vi.mock("@/lib/server", () => ({
  createClient: async () => ({ from, rpc }),
}));

describe("JSON import & product merge", () => {
  beforeEach(() => {
    authorize.mockReset().mockResolvedValue({ ok: true, profile: { id: "admin-1" } });
    from.mockReset();
    rpc.mockReset();
  });

  it("validates single-product and multi-product JSON arrays and rejects invalid inputs", () => {
    const valid = parseAndValidateJsonProducts(
      JSON.stringify([
        {
          name: "Pearl Hair Clip",
          description: "A stylish pearl hair clip.",
          category: "Hair Accessories",
          original_price: 80,
          selling_price: 50,
        },
      ]),
    );
    expect(valid.fatalError).toBeUndefined();
    expect(valid.parsedItems[0].errors).toEqual([]);
    expect(valid.parsedItems[0].category).toBe("Hair Accessories");

    expect(parseAndValidateJsonProducts("{not json").fatalError).toContain("Invalid JSON");
    expect(parseAndValidateJsonProducts('{"name":"Test"}').fatalError).toContain("must be an array");
    expect(parseAndValidateJsonProducts("[]").fatalError).toContain("empty");

    const invalidItem = parseAndValidateJsonProducts(
      JSON.stringify([
        {
          name: "A",
          description: "",
          original_price: 50,
          selling_price: 99,
          sku: " slc-999 ",
          variant_sku: "SLC-999-V001",
        },
      ]),
    );
    expect(invalidItem.parsedItems[0].sku).toBe("SLC-999");
    expect(invalidItem.parsedItems[0].errors.join(" ")).toContain("Unsupported fields: variant_sku");
    expect(invalidItem.parsedItems[0].errors.join(" ")).toContain(
      "selling_price cannot be greater than original_price",
    );
  });

  it("detects possible duplicates against existing DB products and resolves categories", async () => {
    from.mockImplementation((table: string) => ({
      select: async () =>
        table === "categories"
          ? {
              data: [
                { id: "cat-hair", name: "Hair Accessories" },
                { id: "cat-decor", name: "Home Decor" },
              ],
              error: null,
            }
          : {
              data: [
                {
                  id: "11111111-1111-4111-8111-111111111111",
                  sku: "SLC-001",
                  name: "Artificial Flower Bouquet",
                  status: "published",
                  categories: { name: "Home Decor" },
                  product_variants: [
                    { id: "22222222-2222-4222-8222-222222222222", sku: "SLC-001-V001", name: "Default", original_price: 199, selling_price: 99, is_default: true },
                  ],
                },
              ],
              error: null,
            },
    }));

    const result = await previewJsonProducts(
      JSON.stringify([
        {
          name: "  artificial   flower bouquet ",
          description: "Duplicate name match.",
          category: "Home Decor",
          original_price: 199,
          selling_price: 120,
        },
        {
          name: "Pearl Hair Clip",
          description: "New item.",
          category: "hair accessories",
          original_price: 80,
          selling_price: 50,
        },
        {
          name: "Pearl Hair Clip",
          description: "Duplicate inside batch.",
          category: "Unknown Category",
          original_price: 90,
          selling_price: 60,
        },
      ]),
    );

    expect(result.counts).toEqual({ total: 3, new: 0, matchedSku: 0, possibleDuplicate: 2, invalid: 1 });
    expect(result.items[0].importStatus).toBe("possible_duplicate");
    expect(result.items[0].resolution).toBe("skip");
    expect(result.items[0].matches[0].sku).toBe("SLC-001");
    expect(result.items[1].category).toBe("Hair Accessories");
    expect(result.items[1].categoryId).toBe("cat-hair");
    expect(result.items[1].duplicateInBatch).toBe(true);
    expect(result.items[2].importStatus).toBe("invalid");
    expect(result.items[2].errors[0]).toContain("Unknown category");
  });

  it("matches a renamed product by SKU and flags missing, archived, and repeated SKUs", async () => {
    const existing = {
      id: "11111111-1111-4111-8111-111111111111", sku: "SLC-123", name: "Old name", status: "published",
      categories: null, product_variants: [
        { id: "22222222-2222-4222-8222-222222222222", sku: "SLC-123-V001", name: "Default", original_price: 100, selling_price: 25 },
      ],
    };
    const eq = vi.fn().mockResolvedValue({
      error: null, data: [existing, { ...existing, sku: "SLC-456", status: "archived" }],
    });
    const filter = vi.fn(() => ({ eq }));
    from.mockImplementation((table: string) => ({
      select: () => table === "products" ? { filter } : Promise.resolve({ error: null, data: [] }),
    }));
    const row = { name: "Renamed product", description: "Revised description.", original_price: 100, selling_price: 60 };
    const result = await previewJsonProducts(JSON.stringify([
      { ...row, sku: " slc-123 " }, { ...row, sku: "SLC-456" }, { ...row, sku: "SLC-000" },
      { ...row, sku: "slc-999" }, { ...row, sku: "SLC-999" },
    ]));
    expect(filter).toHaveBeenCalledWith("sku", "in", '("SLC-123","SLC-456","SLC-000","SLC-999")');
    expect(eq).toHaveBeenCalledWith("product_variants.is_active", true);
    expect(result.counts).toEqual({ total: 5, new: 0, matchedSku: 1, possibleDuplicate: 0, invalid: 4 });
    expect(result.items[0]).toMatchObject({
      sku: "SLC-123", importStatus: "sku_match", resolution: "update_existing",
      targetProductId: existing.id, targetVariantId: existing.product_variants[0].id,
    });
    expect(result.items[1].errors[0]).toContain("archived");
    expect(result.items[2].errors[0]).toContain("was not found");
    expect(result.items[3].errors[0]).toContain("appears more than once");
    expect(result.items[4].errors[0]).toContain("appears more than once");
  });

  it("rechecks SKU and variant ownership on commit before sending updates to the existing RPC", async () => {
    const targetId = "11111111-1111-4111-8111-111111111111";
    const variantId = "22222222-2222-4222-8222-222222222222";
    const unrelatedId = "33333333-3333-4333-8333-333333333333";
    const operationId = "44444444-4444-4444-8444-444444444444";
    const variants = [
      { id: variantId, sku: "SLC-123-V001", name: "Small" },
      { id: "55555555-5555-4555-8555-555555555555", sku: "SLC-123-V002", name: "Large" },
    ];
    from.mockReturnValue({ select: () => ({
      filter: () => ({ eq: async () => ({
        error: null, data: [{ id: targetId, sku: "SLC-123", status: "published", product_variants: variants }],
      }) }),
    }) });
    rpc.mockResolvedValue({ data: { operationId, updated: 1 }, error: null });
    const row = { index: 1, sku: "slc-123", name: "New name", description: "Revised details.", original_price: 100, selling_price: 55, resolution: "update_existing" };
    const submit = (patch: Record<string, unknown>) => postJsonImport(new Request("http://localhost/api/v1/admin/import/json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "commit", operationId, items: [{ ...row, ...patch }] }),
    }));
    expect((await submit({})).status).toBe(400);
    expect((await submit({ targetProductId: unrelatedId, targetVariantId: variantId })).status).toBe(400);
    expect((await submit({ targetVariantId: unrelatedId })).status).toBe(400);
    expect((await submit({ targetVariantId: variantId, resolution: "create_new" })).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();

    expect((await submit({ targetVariantId: variantId })).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("import_json_products", {
      p_operation_id: operationId,
      p_items: [{ ...row, sku: "SLC-123", targetProductId: targetId, targetVariantId: variantId }],
    });
  });

  it("requires category assignment before publishing a draft", () => {
    const check = validatePublishEligibility(
      { status: "draft", requires_expiry: false, category_id: null },
      [{ is_active: true, stock_quantity: 5, selling_price: 99, expiry_date: null, name: "Default" }],
    );
    expect(check).toEqual({ ok: false, reason: "Assign a category before publishing." });
  });

  it("authorizes and executes JSON import, merge, and convert-to-variant endpoints", async () => {
    authorize.mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 401 }) });
    const unauth = await postJsonImport(
      new Request("http://localhost/api/v1/admin/import/json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "preview", jsonText: "[]" }),
      }),
    );
    expect(unauth.status).toBe(401);

    rpc.mockResolvedValueOnce({
      data: { operationId: "33333333-3333-4333-8333-333333333333", created: 1, updated: 0, skipped: 0, failed: 0, results: [] },
      error: null,
    });
    const commitRes = await postJsonImport(
      new Request("http://localhost/api/v1/admin/import/json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "commit",
          operationId: "33333333-3333-4333-8333-333333333333",
          items: [
            {
              index: 1,
              name: "Pearl Hair Clip",
              description: "Simple clip.",
              original_price: 80,
              selling_price: 50,
              resolution: "create_new",
            },
          ],
        }),
      }),
    );
    expect(commitRes.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("import_json_products", expect.any(Object));

    rpc.mockResolvedValueOnce({
      data: {
        sourceId: "11111111-1111-4111-8111-111111111111",
        targetId: "22222222-2222-4222-8222-222222222222",
        targetSku: "SLC-025",
        targetVariantId: "44444444-4444-4444-8444-444444444444",
      },
      error: null,
    });
    const mergeRes = await postMerge(
      new Request("http://localhost/api/v1/admin/products/11111111-1111-4111-8111-111111111111/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetProductId: "22222222-2222-4222-8222-222222222222",
          targetVariantId: "44444444-4444-4444-8444-444444444444",
          fields: { name: "Velvet Scrunchie", originalPrice: 50, sellingPrice: 30 },
          includeSourceImages: false,
        }),
      }),
      { params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) },
    );
    expect(mergeRes.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("merge_draft_product", expect.any(Object));

    rpc.mockResolvedValueOnce({
      data: {
        sourceId: "11111111-1111-4111-8111-111111111111",
        parentId: "22222222-2222-4222-8222-222222222222",
        parentSku: "SLC-050",
        variantId: "55555555-5555-4555-8555-555555555555",
        variantSku: "SLC-050-V002",
      },
      error: null,
    });
    const convertRes = await postConvertVariant(
      new Request("http://localhost/api/v1/admin/products/11111111-1111-4111-8111-111111111111/convert-variant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parentProductId: "22222222-2222-4222-8222-222222222222",
          variantName: "Black",
          attributes: { Color: "Black" },
        }),
      }),
      { params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) },
    );
    expect(convertRes.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("convert_draft_to_variant", expect.any(Object));
  });
});
