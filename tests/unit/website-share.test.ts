import { describe, expect, it } from "vitest";
import { isActivePublicCoupon } from "@/features/coupons/availability";
import { buildWebsiteShare, websiteShareUrl, type WebsiteShareOffer } from "@/features/storefront/website-share";

const now = Date.parse("2026-11-27T09:00:00Z");
const offer: WebsiteShareOffer = {
  code: "Share-25", type: "percentage", value: 25, minimum_cart_value: 500,
  maximum_discount: 150, applies_to_all: false, ends_at: "2026-11-28T09:00:00Z",
  message_en: "Browse our gift collection.", message_te: "మా బహుమతుల సేకరణను చూడండి.",
};

describe("website share messages", () => {
  it("preserves the coupon code and explains the current offer in English", () => {
    const message = buildWebsiteShare("en", "website", offer, now);
    expect(message.text).toContain("Use coupon code Share-25 for 25% off.");
    expect(message.text).toContain("Minimum order of ₹500 after automatic discounts");
    expect(message.text).toContain("Maximum discount of ₹150.");
    expect(message.text).toContain("selected products only");
    expect(message.text).toContain(offer.message_en);
    expect(message.text).not.toMatch(/sent an order|https:\/\//);
  });

  it("uses Telugu terms and the post-confirmation introduction", () => {
    const { text } = buildWebsiteShare("te", "confirmed", { ...offer, type: "fixed_amount" }, now);
    expect(text).toContain("ఆర్డర్ సందేశం పంపాను");
    expect(text).toContain("₹25 వరకు తగ్గింపు కోసం Share-25");
    expect(text).toContain(offer.message_te);
  });

  it("describes a fixed price against the eligible subtotal", () => {
    const { text } = buildWebsiteShare("en", "website", { ...offer, type: "fixed_price" }, now);
    expect(text).toContain("a price of ₹25 on the eligible subtotal");
  });

  it("uses the standard message at expiry and without an offer", () => {
    const standard = buildWebsiteShare("en", "website", null, now);
    expect(buildWebsiteShare("en", "website", offer, Date.parse(offer.ends_at))).toEqual(standard);
    expect(standard.text).not.toMatch(/coupon|Share-25|Browse our gift collection/);
  });

  it("uses the canonical production storefront root", () => {
    expect(websiteShareUrl("http://localhost:3000")).toBe("https://sridevicollection.vercel.app/");
    expect(websiteShareUrl("https://127.0.0.1")).toBe("https://sridevicollection.vercel.app/");
    expect(websiteShareUrl("https://store.example.com/shop?search=gift")).toBe("https://store.example.com/");
  });

  it("allows admin selection only within an active public coupon's validity period", () => {
    const coupon = { is_active: true, is_public: true, starts_at: new Date(now).toISOString(), ends_at: offer.ends_at };
    expect(isActivePublicCoupon(coupon, now)).toBe(true);
    expect(isActivePublicCoupon(coupon, now - 1)).toBe(false);
    expect(isActivePublicCoupon(coupon, Date.parse(offer.ends_at))).toBe(false);
    expect(isActivePublicCoupon({ ...coupon, is_active: false }, now)).toBe(false);
    expect(isActivePublicCoupon({ ...coupon, is_public: false }, now)).toBe(false);
  });
});
