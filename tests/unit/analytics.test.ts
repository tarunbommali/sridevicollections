// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeDashboardMetrics } from "@/features/analytics/service";
import { readAllPages } from "@/lib/supabase/pagination";

const mockRequireActiveAdminApi = vi.fn();

vi.mock("@/features/auth/service", () => ({
  NO_STORE_HEADERS: { "Cache-Control": "no-store, max-age=0" },
  requireActiveAdminApi: () => mockRequireActiveAdminApi(),
}));

import { GET as getPaymentQr } from "@/app/api/v1/admin/settings/payment-qr/route";

describe("Phase 10 analytics & valuation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("separates actual vs estimated revenue and excludes voided entries (T31)", () => {
    const metrics = computeDashboardMetrics({
      revenueEntries: [
        { amount: 1200, voided_at: null },
        { amount: 500, voided_at: "2026-11-26T10:00:00Z" },
        { amount: 800, voided_at: null },
      ],
      soldMovements: [{ sale_amount: 1500 }, { sale_amount: 400 }],
      variants: [],
    });

    expect(metrics.actualRevenueTotal).toBe(2000);
    expect(metrics.estimatedRevenueTotal).toBe(1900);
  });

  it("tracks unknown purchase cost separately instead of treating as zero (T32)", () => {
    const metrics = computeDashboardMetrics({
      revenueEntries: [],
      soldMovements: [],
      variants: [
        {
          stock_quantity: 5,
          selling_price: 200,
          purchase_cost: 120,
          low_stock_threshold: 3,
          is_active: true,
        },
        {
          stock_quantity: 2,
          selling_price: 150,
          purchase_cost: null,
          low_stock_threshold: 3,
          is_active: true,
        },
        {
          stock_quantity: 0,
          selling_price: 100,
          purchase_cost: 60,
          low_stock_threshold: 3,
          is_active: true,
        },
      ],
    });

    expect(metrics.retailValuation).toBe(1300);
    expect(metrics.knownCostValuation).toBe(600);
    expect(metrics.unknownCostVariantCount).toBe(1);
    expect(metrics.unknownCostUnits).toBe(2);
    expect(metrics.lowStockCount).toBe(1);
    expect(metrics.outOfStockCount).toBe(1);
  });

  it("denies guest access to payment QR endpoint (T26)", async () => {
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

    const res = await getPaymentQr(
      new Request("http://localhost/api/v1/admin/settings/payment-qr"),
    );
    expect(res.status).toBe(401);
  });

  it("paginates across multiple pages in readAllPages without truncating", async () => {
    const pages = [
      [{ id: 1 }, { id: 2 }],
      [{ id: 3 }, { id: 4 }],
      [{ id: 5 }],
    ];
    const query = vi.fn(async (start: number) => {
      const pageIndex = Math.floor(start / 2);
      return { data: pages[pageIndex] ?? [], error: null };
    });

    const rows = await readAllPages(query, "Failed", 2);
    expect(rows).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }]);
    expect(query).toHaveBeenCalledTimes(3);
  });
});
