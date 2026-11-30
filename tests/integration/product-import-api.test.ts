// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as preview } from "@/app/api/v1/admin/import/preview/route";
import { POST as commit } from "@/app/api/v1/admin/import/commit/route";

const { authorize, rpc } = vi.hoisted(() => ({ authorize: vi.fn(), rpc: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

vi.mock("@/features/auth/service", () => ({
  NO_STORE_HEADERS: { "Cache-Control": "no-store" },
  requireActiveAdminApi: authorize,
}));
vi.mock("@/lib/server", () => ({ createClient: async () => ({ rpc }) }));

function request(fields: Record<string, string> = {}) {
  const form = new FormData();
  form.set("file", new File([
    "sku,variant_sku,name,category,original_price,stock_quantity\nITEM-1,VAR-1,Test item,Jewellery,100,0\n",
  ], "products.csv"));
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return new Request("http://localhost/api/v1/admin/import", { method: "POST", body: form });
}

describe("Product import HTTP flow", () => {
  beforeEach(() => {
    authorize.mockReset().mockResolvedValue({ ok: true });
    rpc.mockReset();
  });

  it("rejects unauthenticated requests and commit without confirmation before calling the RPC", async () => {
    authorize.mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 401 }) });
    expect((await preview(request())).status).toBe(401);
    expect((await commit(request())).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("previews without committing and passes the same operation ID on confirmation", async () => {
    const rows = [{ rowNumber: 2, action: "create_draft", errors: [] }];
    rpc.mockResolvedValueOnce({ data: { committed: false, stockMovementsRecorded: 1, rows } });
    const response = await preview(request());
    const { data: result } = await response.json();
    expect(result.counts).toEqual({ created: 1, updated: 0, invalid: 0, skipped: 0 });
    expect(result.rows[0].originalPrice).toBe("100");
    expect(rpc).toHaveBeenNthCalledWith(1, "import_products", {
      p_rows: [expect.objectContaining({ sku: "ITEM-1", variant_sku: "VAR-1", original_price: 100, stock_quantity: 0 })],
      p_commit: false,
      p_operation_id: result.operationId,
    });

    rpc.mockResolvedValueOnce({ data: { committed: true, stockMovementsRecorded: 1, rows } });
    const saved = await commit(request({ confirmed: "true", operationId: result.operationId }));
    expect((await saved.json()).data.committed).toBe(true);
    expect(rpc).toHaveBeenNthCalledWith(2, "import_products", expect.objectContaining({
      p_commit: true, p_operation_id: result.operationId,
    }));
  });

  it("identifies an unavailable import function in the database", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    const response = await preview(request());
    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatchObject({
      code: "IMPORT_DATABASE_SETUP_REQUIRED",
      message: expect.stringContaining("20261126000013"),
    });
  });
});
