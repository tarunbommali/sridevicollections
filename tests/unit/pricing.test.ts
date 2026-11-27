// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  buildDiscountRules,
  calculateCartPricing,
  computeCompetitorSavings,
  resolveAutomaticUnitDiscount,
  type ActiveCouponRule,
  type ActiveDiscountRule,
} from "@/features/pricing/engine";

const NOW_MS = Date.parse("2026-11-26T12:00:00+05:30");

it("caps a case-insensitive coupon after automatic discounts on eligible products only", () => {
  const result = calculateCartPricing({
    items: [
      { variantId: "v1", productId: "eligible", categoryId: "one", baseUnitPrice: 200, quantity: 1 },
      { variantId: "v2", productId: "other", categoryId: "two", baseUnitPrice: 100, quantity: 1 },
    ],
    campaigns: [CAMPAIGNS[0]],
    coupon: { id: "cap", name: "Capped coupon", code: "CAP", type: "percentage", value: 50, maximumDiscount: 30,
      startsAt: "2026-11-01T00:00:00Z", endsAt: "2026-12-01T00:00:00Z", isActive: true,
      minimumCartValue: 0, appliesToAll: false, productIds: ["eligible"], categoryIds: [] },
    requestedCouponCode: " cap ",
    nowMs: NOW_MS,
  });
  expect(result.subtotalAfterAutomaticDiscount).toBe(150);
  expect(result.couponDiscountTotal).toBe(30);
  expect(result.lines.map((line) => line.couponDiscountAmount)).toEqual([30, 0]);
  expect(result.finalSubtotal).toBe(120);
});

it("maps discount targets to their own campaigns and keeps untargeted campaigns", () => {
  const campaign = {
    id: "product-offer", name: "Product offer", description: null, scope: "product",
    type: "percentage", value: 10, starts_at: "2026-11-01", ends_at: "2026-12-01",
    is_active: true, created_by: null, created_at: "2026-11-01", updated_at: "2026-11-01",
  } as const;
  const rules = buildDiscountRules([campaign, { ...campaign, id: "store-offer", scope: "store" }], [
    { id: "one", discount_id: campaign.id, product_id: "p1", category_id: null },
    { id: "two", discount_id: campaign.id, product_id: null, category_id: "c1" },
    { id: "three", discount_id: "other", product_id: "p2", category_id: null },
  ]);
  expect(rules).toEqual([
    { id: "product-offer", name: "Product offer", scope: "product", type: "percentage", value: 10,
      startsAt: "2026-11-01", endsAt: "2026-12-01", isActive: true, productIds: ["p1"], categoryIds: ["c1"] },
    { id: "store-offer", name: "Product offer", scope: "store", type: "percentage", value: 10,
      startsAt: "2026-11-01", endsAt: "2026-12-01", isActive: true, productIds: [], categoryIds: [] },
  ]);
});

const CAMPAIGNS: ActiveDiscountRule[] = [
  {
    id: "store-50",
    name: "Store 50% Off",
    scope: "store",
    type: "percentage",
    value: 50,
    startsAt: "2026-11-01T00:00:00+05:30",
    endsAt: "2026-12-31T23:59:59+05:30",
    isActive: true,
    productIds: [],
    categoryIds: [],
  },
  {
    id: "cat-30",
    name: "Category 30% Off",
    scope: "category",
    type: "percentage",
    value: 30,
    startsAt: "2026-11-01T00:00:00+05:30",
    endsAt: "2026-12-31T23:59:59+05:30",
    isActive: true,
    productIds: [],
    categoryIds: ["cat-1"],
  },
  {
    id: "prod-20",
    name: "Product 20% Off",
    scope: "product",
    type: "percentage",
    value: 20,
    startsAt: "2026-11-01T00:00:00+05:30",
    endsAt: "2026-12-31T23:59:59+05:30",
    isActive: true,
    productIds: ["prod-1"],
    categoryIds: [],
  },
];

describe("Phase 6 centralized pricing engine", () => {
  it("prioritizes product > category > store without stacking (T11 / BR08)", () => {
    const res = resolveAutomaticUnitDiscount(
      { productId: "prod-1", categoryId: "cat-1", baseUnitPrice: 500 },
      CAMPAIGNS,
      NOW_MS,
    );
    expect(res.discountId).toBe("prod-20");
    expect(res.effectiveUnitPrice).toBe(400);
    expect(res.discountPerUnit).toBe(100);
  });

  it("picks lowest effective price when same-priority discounts tie (BR08)", () => {
    const res = resolveAutomaticUnitDiscount(
      { productId: "prod-1", categoryId: "cat-1", baseUnitPrice: 500 },
      [
        ...CAMPAIGNS,
        {
          id: "prod-fixed",
          name: "Product ₹150 Off",
          scope: "product",
          type: "fixed_amount",
          value: 150,
          startsAt: "2026-11-01T00:00:00+05:30",
          endsAt: "2026-12-31T23:59:59+05:30",
          isActive: true,
          productIds: ["prod-1"],
          categoryIds: [],
        },
      ],
      NOW_MS,
    );
    expect(res.discountId).toBe("prod-fixed");
    expect(res.effectiveUnitPrice).toBe(350);
  });

  it("applies 20% auto discount then 10% coupon to ₹500 -> ₹360 (T12)", () => {
    const coupon: ActiveCouponRule = {
      id: "coup-10",
      code: "SAVE10",
      name: "10% Off",
      type: "percentage",
      value: 10,
      minimumCartValue: 400,
      appliesToAll: true,
      startsAt: "2026-11-01T00:00:00+05:30",
      endsAt: "2026-12-31T23:59:59+05:30",
      isActive: true,
      productIds: [],
      categoryIds: [],
    };

    const summary = calculateCartPricing({
      items: [
        {
          variantId: "var-1",
          productId: "prod-1",
          categoryId: "cat-1",
          baseUnitPrice: 500,
          quantity: 1,
        },
      ],
      campaigns: CAMPAIGNS,
      coupon,
      requestedCouponCode: "save10",
      nowMs: NOW_MS,
    });

    expect(summary.baseSubtotal).toBe(500);
    expect(summary.automaticDiscountTotal).toBe(100);
    expect(summary.subtotalAfterAutomaticDiscount).toBe(400);
    expect(summary.couponDiscountTotal).toBe(40);
    expect(summary.couponError).toBeNull();
    expect(summary.finalSubtotal).toBe(360);
  });

  it("rejects expired or below-minimum coupon with explanation (T13 / T39)", () => {
    const expiredCoupon: ActiveCouponRule = {
      id: "coup-exp",
      code: "OLD10",
      name: "Expired",
      type: "percentage",
      value: 10,
      minimumCartValue: 0,
      appliesToAll: true,
      startsAt: "2026-11-01T00:00:00+05:30",
      endsAt: "2026-11-26T11:59:59+05:30",
      isActive: true,
      productIds: [],
      categoryIds: [],
    };

    const expiredResult = calculateCartPricing({
      items: [
        {
          variantId: "var-1",
          productId: "prod-2",
          categoryId: "cat-2",
          baseUnitPrice: 200,
          quantity: 1,
        },
      ],
      campaigns: [],
      coupon: expiredCoupon,
      requestedCouponCode: "OLD10",
      nowMs: NOW_MS,
    });
    expect(expiredResult.couponDiscountTotal).toBe(0);
    expect(expiredResult.couponError).toContain("expired");

    const minOrderCoupon: ActiveCouponRule = {
      ...expiredCoupon,
      endsAt: "2026-12-31T23:59:59+05:30",
      minimumCartValue: 450,
    };
    const minOrderResult = calculateCartPricing({
      items: [
        {
          variantId: "var-1",
          productId: "prod-1",
          categoryId: "cat-1",
          baseUnitPrice: 500,
          quantity: 1,
        },
      ],
      campaigns: CAMPAIGNS, // reduces 500 -> 400 (< 450)
      coupon: minOrderCoupon,
      requestedCouponCode: "OLD10",
      nowMs: NOW_MS,
    });
    expect(minOrderResult.couponDiscountTotal).toBe(0);
    expect(minOrderResult.couponError).toContain("450");
  });

  it("clamps fixed coupon exceeding eligible value to nonnegative total (T14)", () => {
    const bigCoupon: ActiveCouponRule = {
      id: "coup-big",
      code: "FLAT1000",
      name: "Flat ₹1000",
      type: "fixed_amount",
      value: 1000,
      minimumCartValue: 0,
      appliesToAll: true,
      startsAt: "2026-11-01T00:00:00+05:30",
      endsAt: "2026-12-31T23:59:59+05:30",
      isActive: true,
      productIds: [],
      categoryIds: [],
    };

    const summary = calculateCartPricing({
      items: [
        {
          variantId: "var-1",
          productId: "prod-2",
          categoryId: "cat-2",
          baseUnitPrice: 250,
          quantity: 1,
        },
      ],
      campaigns: [],
      coupon: bigCoupon,
      requestedCouponCode: "FLAT1000",
      nowMs: NOW_MS,
    });

    expect(summary.couponDiscountTotal).toBe(250);
    expect(summary.finalSubtotal).toBe(0);
  });

  it("computes product-only competitor savings without treating unknown delivery as free (BR18)", () => {
    const result = computeCompetitorSavings({
      ourEffectivePrice: 180,
      competitorPrice: 250,
      competitorDeliveryCharge: null,
    });
    expect(result.productSavings).toBe(70);
    expect(result.competitorDeliveryDisplay).toBe("Delivery extra / unknown");
  });
});
