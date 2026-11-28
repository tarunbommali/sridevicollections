import type { ValidatedCartResponse } from "@/features/checkout/service";
import { calculateCartPricing, getDisplayDiscount } from "@/features/pricing/engine";

export function previewCartPrices(
  quote: ValidatedCartResponse,
  items: ReadonlyArray<{ variantId: string; quantity: number }>,
  couponCode: string | null,
) {
  const quantities = new Map(items.map(({ variantId, quantity }) => [variantId, quantity]));
  const lineDetails = (quote.lineDetails ?? []).flatMap((line) => {
    const quantity = quantities.get(line.variantId);
    if (quantity === undefined) return [];
    const { savingsPerUnit } = getDisplayDiscount(line.sellingUnitPrice, line.effectiveUnitPrice, line.originalUnitPrice);
    const lineSubtotal = line.effectiveUnitPrice * quantity;
    return [{ ...line, quantity, lineSubtotal, lineTotal: lineSubtotal, savingsAmount: savingsPerUnit * quantity }];
  });
  const coupon = quote.couponPreview?.code.toUpperCase() === couponCode?.toUpperCase() ? quote.couponPreview : undefined;
  const pricing = calculateCartPricing({
    items: lineDetails.map(({ variantId, productId, effectiveUnitPrice, quantity }) => ({
      variantId, productId, quantity, categoryId: "", baseUnitPrice: effectiveUnitPrice,
    })),
    campaigns: [],
    coupon,
    requestedCouponCode: coupon ? couponCode : null,
  });
  return {
    pricing,
    lineDetails: lineDetails.map((line, index) => ({ ...line, lineTotal: pricing.lines[index].lineTotal })),
    totalSavings: lineDetails.reduce((sum, line) => sum + line.savingsAmount, pricing.couponDiscountTotal),
    grandTotal: pricing.finalSubtotal,
  };
}
