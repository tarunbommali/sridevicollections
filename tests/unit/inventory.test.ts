// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeComboCapacity,
  validateAggregateComponentDemand,
} from "@/features/combos/service";
import { getExpiryStatus } from "@/features/inventory/service";
import { adjustStockSchema } from "@/features/inventory/schemas";

const mockRequireActiveAdminApi = vi.fn();
const mockRpc = vi.fn();

vi.mock("@/features/auth/service", () => ({
  NO_STORE_HEADERS: { "Cache-Control": "no-store, max-age=0" },
  requireActiveAdminApi: () => mockRequireActiveAdminApi(),
}));

vi.mock("@/lib/server", () => ({
  createClient: vi.fn(async () => ({
    rpc: mockRpc,
  })),
}));

import { POST as postAdjustStock } from "@/app/api/v1/admin/inventory/adjust/route";

describe("Phase 5 combo capacity & shared demand (BR07 / T09 / T10)", () => {
  it("computes combo capacity as minimum floor(stock / required)", () => {
    expect(
      computeComboCapacity([
        { stockQuantity: 20, quantityRequired: 2 },
        { stockQuantity: 12, quantityRequired: 1 },
        { stockQuantity: 5, quantityRequired: 1 },
      ]),
    ).toBe(5);
  });

  it("returns 0 capacity if any component has unknown or inactive stock", () => {
    expect(
      computeComboCapacity([
        { stockQuantity: 10, quantityRequired: 1 },
        { stockQuantity: null, quantityRequired: 1 },
      ]),
    ).toBe(0);
    expect(
      computeComboCapacity([
        { stockQuantity: 10, quantityRequired: 1, isActive: false },
      ]),
    ).toBe(0);
  });

  it("validates aggregate shared component demand across cart lines (T10)", () => {
    const comboMap = new Map([
      [
        "combo-1",
        [
          { componentVariantId: "scrunchie", quantityRequired: 2 },
          { componentVariantId: "box", quantityRequired: 1 },
        ],
      ],
    ]);
    const stockMap = new Map<string, number | null>([
      ["scrunchie", 5],
      ["box", 10],
    ]);

    // 2 combos (4 scrunchies) + 2 standalone scrunchies = 6 > 5 available
    const shortageResult = validateAggregateComponentDemand(
      [
        { variantId: "combo-1", quantity: 2 },
        { variantId: "scrunchie", quantity: 2 },
      ],
      comboMap,
      stockMap,
    );
    expect(shortageResult.ok).toBe(false);
    if (!shortageResult.ok) {
      expect(shortageResult.shortages).toEqual([
        { variantId: "scrunchie", requested: 6, available: 5 },
      ]);
    }

    // 2 combos (4 scrunchies) + 1 standalone scrunchie = 5 <= 5 available
    const okResult = validateAggregateComponentDemand(
      [
        { variantId: "combo-1", quantity: 2 },
        { variantId: "scrunchie", quantity: 1 },
      ],
      comboMap,
      stockMap,
    );
    expect(okResult.ok).toBe(true);
  });
});

describe("Phase 5 expiry, idempotency, and RPC checks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("classifies expiry status relative to IST date (BR04)", () => {
    expect(getExpiryStatus(null, "2026-11-26")).toBe("none");
    expect(getExpiryStatus("2026-11-26", "2026-11-26")).toBe("expired");
    expect(getExpiryStatus("2026-12-10", "2026-11-26")).toBe("expiring_soon");
    expect(getExpiryStatus("2027-03-01", "2026-11-26")).toBe("ok");
  });

  it("rejects zero quantityChange in adjustStockSchema", () => {
    expect(
      adjustStockSchema.safeParse({
        operationId: "11111111-1111-4111-8111-111111111111",
        variantId: "22222222-2222-4222-8222-222222222222",
        reason: "correction",
        quantityChange: 0,
      }).success,
    ).toBe(false);
  });

  it("returns 409 on idempotency conflict (T08)", async () => {
    mockRequireActiveAdminApi.mockResolvedValue({
      ok: true,
      user: { id: "admin-1" },
      profile: { id: "admin-1", full_name: "Owner", is_active: true },
    });
    mockRpc.mockResolvedValue({
      data: null,
      error: {
        code: "23505",
        message: "Idempotency conflict: operation_id already used with different payload",
      },
    });

    const req = new Request("http://localhost:3000/api/v1/admin/inventory/adjust", {
      method: "POST",
      body: JSON.stringify({
        operationId: "11111111-1111-4111-8111-111111111111",
        variantId: "22222222-2222-4222-8222-222222222222",
        reason: "sold",
        quantityChange: -2,
      }),
    });

    const res = await postAdjustStock(req);
    expect(res.status).toBe(409);
  });

  it("uses the counted-quantity RPC and returns a conflict for an outdated count", async () => {
    mockRequireActiveAdminApi.mockResolvedValue({ ok: true });
    mockRpc.mockResolvedValue({ data: null, error: { code: "40001", message: "Stock changed." } });
    const body = {
      operationId: "11111111-1111-4111-8111-111111111111",
      variantId: "22222222-2222-4222-8222-222222222222",
      mode: "count", expectedQuantity: null, quantity: 0,
    };
    const response = await postAdjustStock(new Request("http://localhost/admin/inventory/adjust", {
      method: "POST", body: JSON.stringify(body),
    }));
    expect(response.status).toBe(409);
    expect(mockRpc).toHaveBeenCalledWith("set_counted_stock", {
      p_operation_id: body.operationId, p_variant_id: body.variantId,
      p_expected_quantity: null, p_quantity: 0, p_notes: null,
    });
  });

  it("enforces deterministic row locking and no nested combos in inventory RPC migration", () => {
    const sql = fs.readFileSync(
      path.resolve(
        import.meta.dirname,
        "../../supabase/migrations/20261126000012_inventory_rpc.sql",
      ),
      "utf8",
    );
    expect(sql).toContain("for update");
    expect(sql).toContain("order by cc.component_variant_id asc");
    expect(sql).toContain("Nested combos are not allowed");
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain("revoke all on function public.adjust_stock");
    expect(sql).toContain("revoke all on function public.sell_combo");
  });

  it("returns zero combo capacity when an expiry-tracked component is expired or missing expiry", () => {
    expect(
      computeComboCapacity([
        { stockQuantity: 10, quantityRequired: 2, isActive: true, requiresExpiry: true, expiryDate: "2000-01-01" },
      ]),
    ).toBe(0);
    expect(
      computeComboCapacity([
        { stockQuantity: 10, quantityRequired: 2, isActive: true, requiresExpiry: true, expiryDate: null },
      ]),
    ).toBe(0);
    expect(
      computeComboCapacity([
        { stockQuantity: 10, quantityRequired: 2, isActive: true, requiresExpiry: true, expiryDate: "2099-12-31" },
      ]),
    ).toBe(5);
  });

  it("defines atomic admin write RPCs and combo component expiry SQL checks", () => {
    const atomicSql = fs.readFileSync(
      path.resolve(import.meta.dirname, "../../supabase/migrations/20261127080000_atomic_admin_writes.sql"),
      "utf8",
    );
    expect(atomicSql).toContain("create or replace function public.replace_combo_components");
    expect(atomicSql).toContain("create or replace function public.create_admin_variant");
    expect(atomicSql).toContain("create or replace function public.update_product_image");
    expect(atomicSql).toContain("revoke all on function public.replace_combo_components");

    const comboExpirySql = fs.readFileSync(
      path.resolve(import.meta.dirname, "../../supabase/migrations/20261127080100_combo_component_expiry.sql"),
      "utf8",
    );
    expect(comboExpirySql).toContain("create or replace function public.get_combo_stock");
    expect(comboExpirySql).toContain("create or replace function public.sell_combo");
    expect(comboExpirySql).toContain("v_component.requires_expiry");
  });
});
