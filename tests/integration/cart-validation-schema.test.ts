// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/v1/cart/validate/route";
import { createPublicClient } from "@/lib/server";

vi.mock("@/lib/server", () => ({ createPublicClient: vi.fn() }));

it.each([false, true])("validates a published product with gift-packing schema present: %s", async (giftPackingMigrated) => {
  const productId = "11111111-1111-4111-8111-111111111111";
  const variantId = "22222222-2222-4222-8222-222222222222";
  const tables = {
    public_store_settings: {
      pickup_enabled: true,
      ordering_enabled: true,
      ...(giftPackingMigrated && { gift_packing_fee: 25, gift_packing_free: false }),
    },
    product_variants: [{
      id: variantId, product_id: productId, sku: "V-1", name: "Standard",
      selling_price: 100, stock_quantity: 10, is_active: true,
    }],
    products: [{
      id: productId, name: "Test product", type: "standard", status: "published",
      ...(giftPackingMigrated && { gift_packing_eligible: true }),
    }],
  };
  const backend = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    const table = url.pathname.split("/").at(-1) as keyof typeof tables;
    if (table === "products" && !giftPackingMigrated && url.searchParams.get("select")?.includes("gift_packing_eligible")) {
      return Response.json({ code: "42703", message: "column products.gift_packing_eligible does not exist" }, { status: 400 });
    }
    return Response.json(tables[table] ?? []);
  });
  vi.mocked(createPublicClient).mockReturnValue(
    createClient("https://example.supabase.co", "test-key", { global: { fetch: backend } }),
  );
  const request = new Request("http://localhost/api/v1/cart/validate", {
    method: "POST",
    body: JSON.stringify({ items: [{ variantId, quantity: 1, ...(giftPackingMigrated && { giftPackQuantity: 1 }) }] }),
  });
  const response = await POST(request);
  expect(response.status).toBe(200);
  const { data } = await response.json();
  expect(data.issues).toEqual([]);
  expect(data.grandTotal).toBe(giftPackingMigrated ? 125 : 100);
  expect(data.lineDetails[0].giftPackingEligible).toBe(giftPackingMigrated);
});
