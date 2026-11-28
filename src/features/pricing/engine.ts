import type { Database, DiscountScope, DiscountType } from "@/types/database.types";

export interface ActiveDiscountRule {
  id: string;
  name: string;
  scope: DiscountScope;
  type: DiscountType;
  value: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  productIds: string[];
  categoryIds: string[];
}

export interface ActiveCouponRule {
  id: string;
  code: string;
  name: string;
  type: DiscountType;
  value: number;
  minimumCartValue: number;
  maximumDiscount?: number | null;
  appliesToAll: boolean;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  productIds: string[];
  categoryIds: string[];
}

export type CouponPricingRule = Omit<ActiveCouponRule, "id" | "name">;

export function couponAppliesToLine(coupon: CouponPricingRule, line: { productId: string; categoryId: string }) {
  return coupon.appliesToAll || coupon.productIds.includes(line.productId) || coupon.categoryIds.includes(line.categoryId);
}

type DiscountCampaign = Database["public"]["Tables"]["discount_campaigns"]["Row"];
type DiscountTarget = Database["public"]["Tables"]["discount_targets"]["Row"];

export function buildDiscountRules(
  campaigns: readonly DiscountCampaign[],
  targets: readonly DiscountTarget[],
): ActiveDiscountRule[] {
  const targetsByCampaign = new Map<string, Pick<ActiveDiscountRule, "productIds" | "categoryIds">>();
  for (const target of targets) {
    const group = targetsByCampaign.get(target.discount_id) ?? { productIds: [], categoryIds: [] };
    if (target.product_id) group.productIds.push(target.product_id);
    if (target.category_id) group.categoryIds.push(target.category_id);
    targetsByCampaign.set(target.discount_id, group);
  }

  return campaigns.map((campaign) => ({
    id: campaign.id,
    name: campaign.name,
    scope: campaign.scope,
    type: campaign.type,
    value: campaign.value,
    startsAt: campaign.starts_at,
    endsAt: campaign.ends_at,
    isActive: campaign.is_active,
    ...(targetsByCampaign.get(campaign.id) ?? { productIds: [], categoryIds: [] }),
  }));
}

interface PricedLineInput {
  variantId: string;
  productId: string;
  categoryId: string;
  baseUnitPrice: number;
  quantity: number;
}

interface PricedLineResult extends PricedLineInput {
  automaticDiscountId: string | null;
  automaticDiscountName: string | null;
  automaticDiscountPerUnit: number;
  effectiveUnitPrice: number;
  lineSubtotalAfterAuto: number;
  couponDiscountAmount: number;
  lineTotal: number;
}

export interface CartPricingSummary {
  lines: PricedLineResult[];
  baseSubtotal: number;
  automaticDiscountTotal: number;
  subtotalAfterAutomaticDiscount: number;
  couponCode: string | null;
  couponDiscountTotal: number;
  couponError: string | null;
  finalSubtotal: number;
}

export function getDisplayDiscount(
  sellingPrice: number,
  effectivePrice: number,
  mrp?: number | null,
) {
  const referencePrice = Math.max(sellingPrice, mrp ?? sellingPrice);
  const savingsPerUnit = Math.max(0, referencePrice - effectivePrice);
  return {
    referencePrice,
    savingsPerUnit,
    percentOff: referencePrice > 0 ? Math.floor((savingsPerUnit * 100) / referencePrice) : 0,
  };
}

/**
 * Checks whether a promotional window is active at `nowMs`.
 */
export function isWithinOfferWindow(
  rule: { isActive: boolean; startsAt: string; endsAt: string },
  nowMs: number = Date.now(),
): boolean {
  if (!rule.isActive) return false;
  const startMs = Date.parse(rule.startsAt);
  const endMs = Date.parse(rule.endsAt);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return false;
  return nowMs >= startMs && nowMs <= endMs;
}

/**
 * Applies a single discount rule to a base rupee price, returning whole rupees (BR10).
 */
function applyDiscountValue(
  basePrice: number,
  type: DiscountType,
  value: number,
): number {
  if (basePrice <= 0) return 0;

  let discounted: number;
  switch (type) {
    case "percentage": {
      const clampedPct = Math.min(100, Math.max(0, value));
      discounted = Math.round(basePrice * (1 - clampedPct / 100));
      break;
    }
    case "fixed_amount":
      discounted = basePrice - Math.max(0, value);
      break;
    case "fixed_price":
      discounted = Math.min(basePrice, Math.max(0, value));
      break;
  }

  return Math.max(0, Math.round(discounted));
}

const SCOPE_PRIORITY: Record<DiscountScope, number> = {
  product: 3,
  category: 2,
  store: 1,
};

/**
 * Selects the winning automatic discount for an item per BR08 / T11:
 * product > category > store; no stacking; tie-breaker is lowest effective price.
 */
export function resolveAutomaticUnitDiscount(
  item: Pick<PricedLineInput, "productId" | "categoryId" | "baseUnitPrice">,
  campaigns: ActiveDiscountRule[],
  nowMs: number = Date.now(),
): {
  discountId: string | null;
  discountName: string | null;
  effectiveUnitPrice: number;
  discountPerUnit: number;
} {
  let bestPriority = 0;
  let bestEffectivePrice = item.baseUnitPrice;
  let bestCampaign: ActiveDiscountRule | null = null;

  for (const campaign of campaigns) {
    if (!isWithinOfferWindow(campaign, nowMs)) continue;

    const matches =
      campaign.scope === "store" ||
      (campaign.scope === "product" &&
        campaign.productIds.includes(item.productId)) ||
      (campaign.scope === "category" &&
        campaign.categoryIds.includes(item.categoryId));

    if (!matches) continue;

    const priority = SCOPE_PRIORITY[campaign.scope];
    const candidatePrice = applyDiscountValue(
      item.baseUnitPrice,
      campaign.type,
      campaign.value,
    );

    if (
      priority > bestPriority ||
      (priority === bestPriority && candidatePrice < bestEffectivePrice)
    ) {
      bestPriority = priority;
      bestEffectivePrice = candidatePrice;
      bestCampaign = campaign;
    }
  }

  return {
    discountId: bestCampaign?.id ?? null,
    discountName: bestCampaign?.name ?? null,
    effectiveUnitPrice: bestEffectivePrice,
    discountPerUnit: Math.max(0, item.baseUnitPrice - bestEffectivePrice),
  };
}

/**
 * Computes full cart pricing: automatic discounts first, then single eligible coupon (BR08-BR10, T11-T14).
 */
export function calculateCartPricing(params: {
  items: PricedLineInput[];
  campaigns: ActiveDiscountRule[];
  coupon?: CouponPricingRule | ActiveCouponRule | null;
  requestedCouponCode?: string | null;
  nowMs?: number;
}): CartPricingSummary {
  const nowMs = params.nowMs ?? Date.now();

  const pricedLines: PricedLineResult[] = params.items.map((item) => {
    const auto = resolveAutomaticUnitDiscount(item, params.campaigns, nowMs);
    const lineSubtotalAfterAuto = auto.effectiveUnitPrice * item.quantity;
    return {
      ...item,
      automaticDiscountId: auto.discountId,
      automaticDiscountName: auto.discountName,
      automaticDiscountPerUnit: auto.discountPerUnit,
      effectiveUnitPrice: auto.effectiveUnitPrice,
      lineSubtotalAfterAuto,
      couponDiscountAmount: 0,
      lineTotal: lineSubtotalAfterAuto,
    };
  });

  const baseSubtotal = pricedLines.reduce(
    (sum, line) => sum + line.baseUnitPrice * line.quantity,
    0,
  );
  const subtotalAfterAutomaticDiscount = pricedLines.reduce(
    (sum, line) => sum + line.lineSubtotalAfterAuto,
    0,
  );
  const automaticDiscountTotal = baseSubtotal - subtotalAfterAutomaticDiscount;

  let couponDiscountTotal = 0;
  let appliedCouponCode: string | null = null;
  let couponError: string | null = null;

  const trimmedCode = params.requestedCouponCode?.trim().toUpperCase();
  if (trimmedCode) {
    const coupon = params.coupon;
    if (!coupon || coupon.code.toUpperCase() !== trimmedCode) {
      couponError = "This coupon is invalid or no longer available.";
    } else if (!isWithinOfferWindow(coupon, nowMs)) {
      couponError = "This coupon has expired or is not currently active.";
    } else if (subtotalAfterAutomaticDiscount < coupon.minimumCartValue) {
      couponError = `Minimum order of ₹${coupon.minimumCartValue} after offers is required for this coupon.`;
    } else {
      const eligibleLines = pricedLines.filter((line) => couponAppliesToLine(coupon, line));

      const eligibleSubtotal = eligibleLines.reduce(
        (sum, line) => sum + line.lineSubtotalAfterAuto,
        0,
      );

      if (eligibleSubtotal <= 0) {
        couponError = "Coupon does not apply to any items in your cart.";
      } else {
        appliedCouponCode = coupon.code;
        if (coupon.type === "percentage") {
          const pct = Math.min(100, Math.max(0, coupon.value));
          couponDiscountTotal = Math.min(
            eligibleSubtotal,
            Math.round((eligibleSubtotal * pct) / 100),
          );
        } else if (coupon.type === "fixed_amount") {
          couponDiscountTotal = Math.min(
            eligibleSubtotal,
            Math.max(0, coupon.value),
          );
        } else {
          // fixed_price coupon on eligible subtotal clamped to nonnegative
          couponDiscountTotal = Math.max(
            0,
            eligibleSubtotal - Math.min(eligibleSubtotal, Math.max(0, coupon.value)),
          );
        }

        // Deterministic proportional allocation across eligible lines
        couponDiscountTotal = Math.min(couponDiscountTotal, coupon.maximumDiscount ?? couponDiscountTotal);
        let remaining = couponDiscountTotal;
        for (let i = 0; i < eligibleLines.length; i++) {
          const line = eligibleLines[i];
          const isLast = i === eligibleLines.length - 1;
          const share = isLast
            ? remaining
            : Math.min(
                remaining,
                Math.round(
                  (line.lineSubtotalAfterAuto / eligibleSubtotal) *
                    couponDiscountTotal,
                ),
              );
          line.couponDiscountAmount = Math.min(line.lineSubtotalAfterAuto, share);
          line.lineTotal = line.lineSubtotalAfterAuto - line.couponDiscountAmount;
          remaining -= line.couponDiscountAmount;
        }
        for (const line of eligibleLines) {
          if (remaining === 0) break;
          const extra = Math.min(remaining, line.lineTotal);
          line.couponDiscountAmount += extra;
          line.lineTotal -= extra;
          remaining -= extra;
        }
      }
    }
  }

  return {
    lines: pricedLines,
    baseSubtotal,
    automaticDiscountTotal,
    subtotalAfterAutomaticDiscount,
    couponCode: appliedCouponCode,
    couponDiscountTotal,
    couponError,
    finalSubtotal: Math.max(
      0,
      subtotalAfterAutomaticDiscount - couponDiscountTotal,
    ),
  };
}

/**
 * Computes product-only savings against a verified competitor price (BR18).
 * Unknown delivery charge (null) is never treated as free delivery.
 */
export function computeCompetitorSavings(params: {
  ourEffectivePrice: number;
  competitorPrice: number;
  competitorDeliveryCharge: number | null;
}): {
  productSavings: number;
  competitorDeliveryDisplay: string;
} {
  return {
    productSavings: Math.max(0, params.competitorPrice - params.ourEffectivePrice),
    competitorDeliveryDisplay:
      params.competitorDeliveryCharge === null
        ? "Delivery extra / unknown"
        : params.competitorDeliveryCharge === 0
          ? "Free delivery"
          : `+₹${params.competitorDeliveryCharge} delivery`,
  };
}
