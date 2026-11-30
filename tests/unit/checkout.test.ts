// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculateDeliveryFee } from "@/features/delivery/service";
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
} from "@/features/whatsapp/message";
import { checkoutWhatsappSchema } from "@/features/checkout/schemas";
import { cartReducer } from "@/features/cart/cart-context";

const mockMaybeSingle = vi.fn();

vi.mock("@/lib/server", () => ({
  createPublicClient: vi.fn(() => ({
    from: () => ({
      select: () => ({
        maybeSingle: mockMaybeSingle,
      }),
    }),
  })),
}));

import { POST as postWhatsappCheckout } from "@/app/api/v1/checkout/whatsapp/route";

describe("Phase 8 delivery & WhatsApp checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("evaluates delivery minimum after coupon and free threshold (T15 / T16 / T17)", () => {
    const zone = {
      name: "Pundi",
      minimum_order_amount: 300,
      delivery_charge: 20,
      free_delivery_threshold: 500,
      is_active: true,
    };

    // Below minimum after coupon -> ineligible
    const belowMin = calculateDeliveryFee({
      fulfillment: "delivery",
      subtotalAfterDiscounts: 280,
      pickupEnabled: true,
      homeDeliveryEnabled: true,
      zone,
    });
    expect(belowMin.eligible).toBe(false);

    // Above minimum, below free threshold -> ₹20
    const standardFee = calculateDeliveryFee({
      fulfillment: "delivery",
      subtotalAfterDiscounts: 360,
      pickupEnabled: true,
      homeDeliveryEnabled: true,
      zone,
    });
    expect(standardFee).toEqual({
      eligible: true,
      deliveryCharge: 20,
      reason: null,
      zoneName: "Pundi",
    });

    // Pickup -> always ₹0, no minimum (T16)
    const pickup = calculateDeliveryFee({
      fulfillment: "pickup",
      subtotalAfterDiscounts: 50,
      pickupEnabled: true,
      homeDeliveryEnabled: true,
      zone: null,
    });
    expect(pickup.eligible).toBe(true);
    expect(pickup.deliveryCharge).toBe(0);

    // Unsupported area -> pickup only message (T17)
    const unsupported = calculateDeliveryFee({
      fulfillment: "delivery",
      subtotalAfterDiscounts: 500,
      pickupEnabled: true,
      homeDeliveryEnabled: true,
      zone: null,
    });
    expect(unsupported.eligible).toBe(false);
    expect(unsupported.reason).toContain("pickup is available");
  });

  it("requires phone and delivery address for delivery (T20)", () => {
    expect(
      checkoutWhatsappSchema.safeParse({
        items: [
          { variantId: "11111111-1111-4111-8111-111111111111", quantity: 1 },
        ],
        fulfillment: "delivery",
        phone: "123",
        address: "Main Road",
      }).success,
    ).toBe(false);

    expect(
      checkoutWhatsappSchema.safeParse({
        items: [
          { variantId: "11111111-1111-4111-8111-111111111111", quantity: 1 },
        ],
        fulfillment: "delivery",
        phone: "9876543210",
        address: "",
      }).success,
    ).toBe(false);

    expect(
      checkoutWhatsappSchema.safeParse({
        items: [
          { variantId: "11111111-1111-4111-8111-111111111111", quantity: 1 },
        ],
        fulfillment: "pickup",
        phone: "9876543210",
      }).success,
    ).toBe(true);
  });

  it.each([4, -1, 1.5, "1"])("rejects an invalid gift-pack quantity (%s)", (giftPackQuantity) => {
    expect(checkoutWhatsappSchema.safeParse({
      items: [{ variantId: "11111111-1111-4111-8111-111111111111", quantity: 3, giftPackQuantity }],
      fulfillment: "pickup",
      phone: "9876543210",
    }).success).toBe(false);
  });

  it("builds encoded English & Telugu WhatsApp order URLs (T21 / T33)", () => {
    const teMsg = buildWhatsAppOrderMessage({
      storeName: "Sridevi Ladies Corner",
      language: "te",
      fulfillment: "pickup",
      areaName: null,
      customerPhone: "9876543210",
      lines: [
        {
          productName: "Pearl Bangles",
          variantName: "2.4",
          sku: "SLC-001",
          quantity: 1,
          originalUnitPrice: 200,
          sellingUnitPrice: 175,
          effectiveUnitPrice: 150,
          lineTotal: 150,
        },
      ],
      subtotalAfterAutomaticDiscount: 150,
      couponCode: null,
      couponDiscountTotal: 0,
      deliveryCharge: 0,
      grandTotal: 150,
    });
    expect(teMsg).toContain("ఆర్డర్ అభ్యర్థన");
    expect(teMsg).toContain("అసలు ధర: ~₹200~ · ఆఫర్ ధర: *₹150* ఒక్కొక్కటి");
    expect(buildWhatsAppUrl("+91 98765-43210")).toBe("https://wa.me/919876543210");
    const url = buildWhatsAppUrl("+91 98765-43210", teMsg);
    expect(url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
  });

  it("shows the original and offer unit prices only when there is a saving", () => {
    const line = {
      productName: "Pearl Bangles", variantName: "Default", sku: "SLC-001", quantity: 2,
      originalUnitPrice: null, sellingUnitPrice: 175, effectiveUnitPrice: 150, lineTotal: 300,
    };
    const message = buildWhatsAppOrderMessage({
      storeName: "Sridevi Collections", language: "en", fulfillment: "pickup",
      areaName: null, customerPhone: "9876543210",
      lines: [line, { ...line, effectiveUnitPrice: 175, lineTotal: 350 }],
      subtotalAfterAutomaticDiscount: 650, couponCode: "SAVE", couponDiscountTotal: 50,
      productDiscountTotal: 50, totalSavings: 100,
      deliveryCharge: 0, grandTotal: 600,
    });
    expect(message).toContain("x 2 = ₹300\n   Original price: ~₹175~ · Offer price: *₹150* each");
    expect(message).toContain("x 2 = ₹350\n   Price: ₹175 each");
    expect(message).toContain("Coupon (SAVE): -₹50");
    expect(message).toContain("Subtotal after coupon: ₹600");
    expect(message).toContain("Product discounts: -₹50");
    expect(message).toContain("Total savings: ₹100");
    expect(message).toContain("Total: *₹600*");
  });

  it("retains cart state and enforces 50-line cap in cartReducer (T22)", () => {
    let state = { items: [], couponCode: null } as ReturnType<typeof cartReducer>;
    for (let i = 0; i < 55; i++) {
      state = cartReducer(state, {
        type: "ADD_ITEM",
        variantId: `var-${i}`,
        quantity: 1,
      });
    }
    expect(state.items).toHaveLength(50);
  });

  it("blocks checkout with 403 when ordering_enabled is false (T23)", async () => {
    mockMaybeSingle.mockResolvedValue({
      data: {
        store_name: "Sridevi Ladies Corner",
        ordering_enabled: false,
        whatsapp_number: "919876543210",
      },
      error: null,
    });

    const req = new Request("http://localhost:3000/api/v1/checkout/whatsapp", {
      method: "POST",
      body: JSON.stringify({
        items: [
          { variantId: "11111111-1111-4111-8111-111111111111", quantity: 1 },
        ],
        fulfillment: "pickup",
        phone: "9876543210",
      }),
    });

    const res = await postWhatsappCheckout(req);
    expect(res.status).toBe(403);
    expect(res.headers.get("cache-control")).toBe("no-store, max-age=0");
  });
});
