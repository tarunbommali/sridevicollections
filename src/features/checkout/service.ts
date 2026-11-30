import { createHash } from "node:crypto";
import { createPublicClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { getExpiryStatus } from "@/features/inventory/service";
import { computeComboCapacity, validateAggregateComponentDemand } from "@/features/combos/service";
import {
  buildDiscountRules,
  calculateCartPricing,
  couponAppliesToLine,
  getDisplayDiscount,
  isWithinOfferWindow,
  type ActiveCouponRule,
  type CartPricingSummary,
  type CouponPricingRule,
} from "@/features/pricing/engine";
import {
  calculateDeliveryFee,
  type DeliveryCalculationResult,
} from "@/features/delivery/service";
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
} from "@/features/whatsapp/message";
import type {
  CheckoutWhatsappInput,
  ValidateCartInput,
} from "@/features/checkout/schemas";

export interface ValidatedCartResponse {
  pricing: CartPricingSummary;
  couponPreview?: CouponPricingRule;
  totalSavings: number;
  delivery: DeliveryCalculationResult;
  giftPacking?: { unitPrice: number; packCount: number; charge: number };
  grandTotal: number;
  orderingEnabled: boolean;
  issues: string[];
  unavailableLines: Array<{ variantId: string; name?: string }>;
  quoteFingerprint: string;
  lineDetails: Array<{
    variantId: string;
    productId: string;
    productName: string;
    productSlug: string | null;
    variantName: string;
    sku: string;
    quantity: number;
    giftPackingEligible?: boolean;
    giftPackQuantity?: number;
    availableStock: number | null;
    thumbnailUrl: string | null;
    originalUnitPrice: number | null;
    sellingUnitPrice: number;
    effectiveUnitPrice: number;
    automaticDiscountName: string | null;
    discountPercent: number;
    savingsAmount: number;
    lineSubtotal: number;
    lineTotal: number;
  }>;
}

async function readCheckoutSettings(supabase: ReturnType<typeof createPublicClient>) {
  const { data, error } = await supabase.from("public_store_settings").select("*").maybeSingle();
  if (error || !data) {
    throw new AppError("DB_ERROR", "Failed to load checkout settings.", 503);
  }
  return data;
}

export function validateCartOnServer(input: ValidateCartInput): Promise<ValidatedCartResponse> {
  const supabase = createPublicClient();
  return evaluateCart(input, supabase, readCheckoutSettings(supabase));
}

async function evaluateCart(
  input: ValidateCartInput,
  supabase: ReturnType<typeof createPublicClient>,
  settings: ReturnType<typeof readCheckoutSettings>,
): Promise<ValidatedCartResponse> {
  const variantIds = [...new Set(input.items.map((i) => i.variantId))];

  const [
    { data: variants, error: varError },
    store,
    { data: campaigns, error: campaignError },
    { data: discountTargets, error: discountTargetError },
    zoneResult,
    couponResult,
  ] = await Promise.all([
    supabase
      .from("product_variants")
      .select(
        "id, product_id, sku, name, original_price, selling_price, stock_quantity, expiry_date, is_active",
      )
      .in("id", variantIds),
    settings,
    supabase.from("discount_campaigns").select("*").eq("is_active", true),
    supabase.from("discount_targets").select("*"),
    input.fulfillment === "delivery" && input.areaId
      ? supabase
          .from("delivery_zones")
          .select("*")
          .eq("id", input.areaId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    input.couponCode?.trim()
      ? supabase
          .from("coupons")
          .select("*")
          .eq("code", input.couponCode.trim().toUpperCase())
          .eq("is_public", true)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (varError || campaignError || discountTargetError || zoneResult.error || couponResult.error) {
    throw new AppError("DB_ERROR", "Failed to validate cart pricing or availability.", 503);
  }

  const giftPackingUnitPrice = typeof store.gift_packing_fee === "number"
    ? (store.gift_packing_free ? 0 : store.gift_packing_fee)
    : null;
  const baseProductColumns = "id, name, slug, category_id, type, status, requires_expiry";
  const productIds = [
    ...new Set((variants ?? []).map((v) => v.product_id)),
  ];
  const productTable = supabase.from("products");
  const productQuery = giftPackingUnitPrice === null
    ? productTable.select(baseProductColumns)
    : productTable.select(`${baseProductColumns}, gift_packing_eligible`);
  const [{ data: products, error: productError }, { data: images }] =
    productIds.length > 0
      ? await Promise.all([
          productQuery.in("id", productIds).eq("status", "published"),
          supabase
            .from("product_images")
            .select("product_id, variant_id, secure_url")
            .in("product_id", productIds)
            .order("is_primary", { ascending: false })
            .order("display_order")
            .order("id"),
        ])
      : [{ data: [], error: null }, { data: [] }];

  if (productError) {
    throw new AppError("DB_ERROR", "Failed to validate cart products.", 503);
  }

  const productMap = new Map((products ?? []).map((p) => [p.id, p]));
  const variantMap = new Map((variants ?? []).map((v) => [v.id, v]));
  const imageByVariant = new Map<string, string>();
  const imageByProduct = new Map<string, string>();
  for (const image of images ?? []) {
    if (image.variant_id) {
      if (variantMap.get(image.variant_id)?.product_id === image.product_id && !imageByVariant.has(image.variant_id)) {
        imageByVariant.set(image.variant_id, image.secure_url);
      }
    } else if (!imageByProduct.has(image.product_id)) {
      imageByProduct.set(image.product_id, image.secure_url);
    }
  }

  // Load combo components for any combo variants in the cart
  const comboVariantIds = (variants ?? [])
    .filter((v) => productMap.get(v.product_id)?.type === "combo")
    .map((v) => v.id);

  const comboMap = new Map<
    string,
    Array<{ componentVariantId: string; quantityRequired: number }>
  >();
  const stockByVariant = new Map<string, number | null>(
    (variants ?? []).map((v) => [v.id, v.stock_quantity]),
  );

  if (comboVariantIds.length > 0) {
    const { data: comboRows, error: comboError } = await supabase
      .from("combo_components")
      .select("combo_variant_id, component_variant_id, quantity_required")
      .in("combo_variant_id", comboVariantIds);

    if (comboError) {
      throw new AppError("DB_ERROR", "Failed to validate combo components.", 503);
    }

    for (const row of comboRows ?? []) {
      const list = comboMap.get(row.combo_variant_id) ?? [];
      list.push({
        componentVariantId: row.component_variant_id,
        quantityRequired: row.quantity_required,
      });
      comboMap.set(row.combo_variant_id, list);
    }

    const compIds = [...new Set((comboRows ?? []).map((r) => r.component_variant_id))];
    if (compIds.length > 0) {
      const { data: compVars, error: componentError } = await supabase
        .from("product_variants")
        .select("id, product_id, stock_quantity, is_active, expiry_date")
        .in("id", compIds);
      if (componentError) {
        throw new AppError("DB_ERROR", "Failed to validate combo stock.", 503);
      }
      const compProductIds = [...new Set((compVars ?? []).map((cv) => cv.product_id))];
      const { data: compProducts, error: compProductError } = compProductIds.length > 0
        ? await supabase
            .from("products")
            .select("id, requires_expiry, status")
            .in("id", compProductIds)
        : { data: [], error: null };
      if (compProductError) {
        throw new AppError("DB_ERROR", "Failed to validate combo components.", 503);
      }
      const compProductMap = new Map((compProducts ?? []).map((p) => [p.id, p]));
      for (const cv of compVars ?? []) {
        const compProduct = compProductMap.get(cv.product_id);
        const isExpired = Boolean(
          compProduct?.requires_expiry &&
            (!cv.expiry_date || getExpiryStatus(cv.expiry_date) === "expired"),
        );
        const isSellable = cv.is_active && compProduct?.status === "published" && !isExpired;
        stockByVariant.set(cv.id, isSellable ? cv.stock_quantity : 0);
      }
    }
  }

  const issues: string[] = [];
  const unavailableLines: ValidatedCartResponse["unavailableLines"] = [];
  const validLineInputs: Array<{
    variantId: string;
    productId: string;
    categoryId: string;
    baseUnitPrice: number;
    quantity: number;
    giftPackingEligible: boolean;
    giftPackQuantity: number;
    productName: string;
    variantName: string;
    sku: string;
  }> = [];

  for (const item of input.items) {
    const variant = variantMap.get(item.variantId);
    const product = variant ? productMap.get(variant.product_id) : undefined;
    if (!variant || !product || !variant.is_active || variant.selling_price === null) {
      issues.push("An item in your cart is no longer available.");
      unavailableLines.push({ variantId: item.variantId, name: product?.name });
      continue;
    }

    if (
      product.requires_expiry &&
      getExpiryStatus(variant.expiry_date) === "expired"
    ) {
      issues.push(`${product.name} (${variant.name}) has expired.`);
      unavailableLines.push({ variantId: item.variantId, name: product.name });
      continue;
    }

    if (product.type === "combo" && !comboMap.has(variant.id)) {
      issues.push(`${product.name} (${variant.name}) is unavailable.`);
      unavailableLines.push({ variantId: item.variantId, name: product.name });
      continue;
    }

    const giftPackingEligible =
      "gift_packing_eligible" in product && product.gift_packing_eligible === true;
    if (item.giftPackQuantity && !giftPackingEligible) {
      issues.push(`Gift packing is unavailable for ${product.name} (${variant.name}).`);
    }

    validLineInputs.push({
      variantId: variant.id,
      productId: product.id,
      categoryId: product.category_id ?? "",
      baseUnitPrice: variant.selling_price,
      quantity: item.quantity,
      giftPackingEligible,
      giftPackQuantity: giftPackingEligible ? item.giftPackQuantity ?? 0 : 0,
      productName: product.name,
      variantName: variant.name,
      sku: variant.sku,
    });
  }

  // Aggregate stock check across standard + combo components (T10)
  const demandCheck = validateAggregateComponentDemand(
    validLineInputs.map((l) => ({
      variantId: l.variantId,
      quantity: l.quantity,
    })),
    comboMap,
    stockByVariant,
  );
  if (!demandCheck.ok) {
    for (const shortage of demandCheck.shortages) {
      issues.push(
        `Insufficient stock for an item (requested ${shortage.requested}, available ${shortage.available}).`,
      );
    }
  }

  const discountRules = buildDiscountRules(campaigns ?? [], discountTargets ?? []);

  let couponRule: ActiveCouponRule | null = null;
  if (couponResult.data) {
    const c = couponResult.data;
    const { data: couponTargets, error: couponTargetError } = c.applies_to_all
      ? { data: [], error: null }
      : await supabase
          .from("coupon_targets")
          .select("*")
          .eq("coupon_id", c.id);

    if (couponTargetError) {
      throw new AppError("DB_ERROR", "Failed to validate coupon eligibility.", 503);
    }

    couponRule = {
      id: c.id,
      code: c.code,
      name: c.name,
      type: c.type,
      value: c.value,
      minimumCartValue: c.minimum_cart_value,
      maximumDiscount: c.maximum_discount,
      appliesToAll: c.applies_to_all,
      startsAt: c.starts_at,
      endsAt: c.ends_at,
      isActive: c.is_active,
      productIds: (couponTargets ?? [])
        .map((t) => t.product_id)
        .filter((id): id is string => Boolean(id)),
      categoryIds: (couponTargets ?? [])
        .map((t) => t.category_id)
        .filter((id): id is string => Boolean(id)),
    };
  }

  const pricing = calculateCartPricing({
    items: validLineInputs,
    campaigns: discountRules,
    coupon: couponRule,
    requestedCouponCode: input.couponCode,
  });

  if (pricing.couponError) {
    issues.push(pricing.couponError);
  }

  const delivery = calculateDeliveryFee({
    fulfillment: input.fulfillment,
    subtotalAfterDiscounts: pricing.finalSubtotal,
    pickupEnabled: store.pickup_enabled === true,
    homeDeliveryEnabled: store.home_delivery_enabled === true,
    zone: zoneResult.data ?? null,
  });

  if (!delivery.eligible && delivery.reason) {
    issues.push(delivery.reason);
  }

  const lineMeta = new Map(validLineInputs.map((l) => [l.variantId, l]));
  const lineDetails = pricing.lines.map((line) => {
    const meta = lineMeta.get(line.variantId)!;
    const originalUnitPrice = variantMap.get(line.variantId)?.original_price ?? null;
    const components = comboMap.get(line.variantId);
    const stockForLine = (variantId: string, required: number) => {
      const stock = stockByVariant.get(variantId);
      if (stock == null) return null;
      const otherDemand = (demandCheck.totalDemandByVariant.get(variantId) ?? 0) - line.quantity * required;
      return Math.max(0, stock - otherDemand);
    };
    const availableStock = components
      ? computeComboCapacity(components.map(({ componentVariantId, quantityRequired }) => ({
        quantityRequired, stockQuantity: stockForLine(componentVariantId, quantityRequired),
      })))
      : stockForLine(line.variantId, 1);
    const { savingsPerUnit, percentOff } = getDisplayDiscount(
      line.baseUnitPrice, line.effectiveUnitPrice, originalUnitPrice,
    );
    return {
      variantId: line.variantId,
      productId: line.productId,
      productName: meta.productName,
      productSlug: productMap.get(line.productId)?.slug ?? null,
      variantName: meta.variantName,
      sku: meta.sku,
      quantity: line.quantity,
      giftPackingEligible: meta.giftPackingEligible,
      giftPackQuantity: meta.giftPackQuantity,
      availableStock,
      thumbnailUrl: imageByVariant.get(line.variantId) ?? imageByProduct.get(line.productId) ?? null,
      originalUnitPrice,
      sellingUnitPrice: line.baseUnitPrice,
      effectiveUnitPrice: line.effectiveUnitPrice,
      automaticDiscountName: line.automaticDiscountName,
      discountPercent: percentOff,
      savingsAmount: savingsPerUnit * line.quantity,
      lineSubtotal: line.lineSubtotalAfterAuto,
      lineTotal: line.lineTotal,
    };
  });

  const packCount = lineDetails.reduce((sum, line) => sum + line.giftPackQuantity, 0);
  const unitPrice = giftPackingUnitPrice ?? 0;
  const giftPacking = { unitPrice, packCount, charge: packCount * unitPrice };
  const grandTotal = pricing.finalSubtotal + delivery.deliveryCharge + giftPacking.charge;
  const quoteFingerprint = createHash("sha256").update(JSON.stringify({
    fulfillment: input.fulfillment,
    areaId: input.fulfillment === "delivery" ? input.areaId : null,
    delivery,
    subtotalAfterOffers: pricing.subtotalAfterAutomaticDiscount,
    couponCode: pricing.couponCode,
    couponDiscount: pricing.couponDiscountTotal,
    grandTotal,
    ...(packCount > 0 && {
      giftPacking,
      packedLines: lineDetails.filter((line) => line.giftPackQuantity > 0)
        .map(({ variantId, giftPackQuantity }) => ({ variantId, giftPackQuantity })),
    }),
    lines: lineDetails.map((line) => ({
      variantId: line.variantId, quantity: line.quantity, originalPrice: line.originalUnitPrice,
      sellingPrice: line.sellingUnitPrice, effectivePrice: line.effectiveUnitPrice,
      offer: line.automaticDiscountName, total: line.lineTotal,
    })),
  })).digest("hex");

  return {
    pricing,
    ...(couponRule && isWithinOfferWindow(couponRule) && {
      couponPreview: {
        code: couponRule.code,
        type: couponRule.type,
        value: couponRule.value,
        minimumCartValue: couponRule.minimumCartValue,
        maximumDiscount: couponRule.maximumDiscount,
        startsAt: couponRule.startsAt,
        endsAt: couponRule.endsAt,
        isActive: couponRule.isActive,
        appliesToAll: couponRule.appliesToAll,
        productIds: couponRule.appliesToAll ? [] : [...new Set(validLineInputs
          .filter((line) => couponAppliesToLine(couponRule, line)).map((line) => line.productId))],
        categoryIds: [],
      },
    }),
    totalSavings: lineDetails.reduce((sum, line) => sum + line.savingsAmount, pricing.couponDiscountTotal),
    delivery,
    giftPacking,
    grandTotal,
    orderingEnabled: store.ordering_enabled ?? false,
    issues,
    unavailableLines,
    quoteFingerprint,
    lineDetails,
  };
}

export async function createWhatsappCheckout(input: CheckoutWhatsappInput) {
  const supabase = createPublicClient();
  const settings = readCheckoutSettings(supabase);
  const store = await settings;

  if (!store.ordering_enabled) {
    throw new AppError(
      "ORDERING_DISABLED",
      "Online WhatsApp ordering is currently paused.",
      403,
    );
  }

  if (!store.whatsapp_number) {
    throw new AppError(
      "CONFIG_ERROR",
      "Store WhatsApp number is not configured yet.",
      502,
    );
  }

  const validation = await evaluateCart(input, supabase, settings);
  if (validation.issues.length > 0) {
    return {
      requiresReview: true as const,
      requiresStoreConfirmation: true as const,
      ...validation,
      message: null,
      whatsappUrl: null,
    };
  }

  const totalChanged = input.acknowledgedTotal !== undefined && input.acknowledgedTotal !== validation.grandTotal;
  const quoteChanged = input.acknowledgedQuote !== undefined && input.acknowledgedQuote !== validation.quoteFingerprint;
  if (totalChanged || quoteChanged) {
    return {
      requiresReview: true as const,
      reviewReason: totalChanged ? "total_changed" as const : "quote_changed" as const,
      requiresStoreConfirmation: true as const,
      ...validation,
      issues: [
        "Your order prices, offers or delivery details changed. Review the updated summary before continuing.",
      ],
      message: null,
      whatsappUrl: null,
    };
  }

  const message = buildWhatsAppOrderMessage({
    storeName: store.store_name,
    language: input.language,
    fulfillment: input.fulfillment,
    areaName: validation.delivery.zoneName,
    customerPhone: input.phone,
    customerName: input.name,
    deliveryAddress: input.address,
    landmark: input.landmark,
    notes: input.notes,
    lines: validation.lineDetails,
    subtotalAfterAutomaticDiscount:
      validation.pricing.subtotalAfterAutomaticDiscount,
    productDiscountTotal: validation.totalSavings - validation.pricing.couponDiscountTotal,
    totalSavings: validation.totalSavings,
    couponCode: validation.pricing.couponCode,
    couponDiscountTotal: validation.pricing.couponDiscountTotal,
    deliveryCharge: validation.delivery.deliveryCharge,
    giftPacking: validation.giftPacking,
    grandTotal: validation.grandTotal,
  });

  const whatsappUrl = buildWhatsAppUrl(store.whatsapp_number, message);

  return {
    requiresReview: false as const,
    requiresStoreConfirmation: true as const,
    ...validation,
    message,
    whatsappUrl,
  };
}
