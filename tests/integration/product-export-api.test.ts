// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/admin/export/products/route";
import { parseSpreadsheetRows } from "@/features/imports/spreadsheet";

const { authorize, from } = vi.hoisted(() => ({ authorize: vi.fn(), from: vi.fn() }));
vi.mock("@/features/auth/service", () => ({
  NO_STORE_HEADERS: { "Cache-Control": "no-store" },
  requireActiveAdminApi: authorize,
}));
vi.mock("@/lib/server", () => ({ createClient: async () => ({ from }) }));

const fixtures = {
  products: [{ id: "product", sku: "ITEM-1", name: "Test item", category_id: "category", status: "draft" }],
  product_variants: [{
    product_id: "product", sku: "VAR-1", name: "Standard", purchase_cost: null,
    selling_price: 80, original_price: null, stock_quantity: 0, import_image_filename: "VAR-1.jpg",
  }],
  categories: [{ id: "category", name: "Jewellery" }],
};

describe("Product export HTTP flow", () => {
  beforeEach(() => {
    authorize.mockReset().mockResolvedValue({ ok: true });
    from.mockReset().mockImplementation((table: keyof typeof fixtures) => ({
      select: () => ({
        order: () => ({ range: async () => ({ data: fixtures[table] }) }),
      }),
    }));
  });

  it.each(["csv", "xlsx"])("exports %s with reimportable SKUs, category names, blank prices and zero stock", async (format) => {
    const response = await GET(new Request(`http://localhost/api/v1/admin/export/products?format=${format}`));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain(`sridevi-products.${format}`);
    const [row] = await parseSpreadsheetRows(await response.arrayBuffer(), `products.${format}`);
    expect(row.errors).toEqual([]);
    expect(row.values).toMatchObject({
      sku: "ITEM-1", variant_sku: "VAR-1", category: "Jewellery",
      purchase_cost: "", selling_price: "80", original_price: "", stock_quantity: "0", image_filename: "VAR-1.jpg",
    });
  });

  it("rejects unauthorized exports before reading the database", async () => {
    authorize.mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 403 }) });
    expect((await GET(new Request("http://localhost/api/v1/admin/export/products"))).status).toBe(403);
    expect(from).not.toHaveBeenCalled();
  });
});
