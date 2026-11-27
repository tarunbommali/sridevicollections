import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { getExpiryStatus } from "@/features/inventory/service";
import { validateAggregateComponentDemand } from "@/features/combos/service";
import {
  calculateCartPricing,
  getDisplayDiscount,
  type ActiveCouponRule,
  type ActiveDiscountRule,
  type CartPricingSummary,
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
  totalSavings: number;
  delivery: DeliveryCalculationResult;
  grandTotal: number;
  orderingEnabled: boolean;
  issues: string[];
  lineDetails: Array<{
    variantId: string;
    productId: string;
    productName: string;
    variantName: string;
    sku: string;
    quantity: number;
    thumbnailUrl: string | null;
    originalUnitPrice: number | null;
    sellingUnitPrice: number;
    effectiveUnitPrice: number;
    automaticDiscountName: string | null;
    discountPercent: number;
    savingsAmount: number;
    lineTotal: number;
  }>;
}

export async function validateCartOnServer(
  input: ValidateCartInput,
): Promise<ValidatedCartResponse> {
  const supabase = await createClient();
  const variantIds = [...new Set(input.items.map((i) => i.variantId))];

  const [
    { data: variants, error: varError },
    { data: store },
    { data: campaigns },
    { data: discountTargets },
    zoneResult,
    couponResult,
  ] = await Promise.all([
    supabase
      .from("product_variants")
      .select(
        "id, product_id, sku, name, original_price, selling_price, stock_quantity, expiry_date, is_active",
      )
      .in("id", variantIds),
    supabase.from("public_store_settings").select("*").maybeSingle(),
    supabase.from("discount_campaigns").select("*").eq("is_active", true),
    supabase.from("discount_targets").select("*"),
    input.areaId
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
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (varError) {
    throw new AppError("DB_ERROR", "Failed to validate cart items.", 500);
  }

  const productIds = [
    ...new Set((variants ?? []).map((v) => v.product_id)),
  ];
  const [{ data: products }, { data: images }] =
    productIds.length > 0
      ? await Promise.all([
          supabase
            .from("products")
            .select("id, name, category_id, type, status, requires_expiry")
            .in("id", productIds)
            .eq("status", "published"),
          supabase
            .from("product_images")
            .select("product_id, variant_id, secure_url")
            .in("product_id", productIds)
            .order("is_primary", { ascending: false })
            .order("display_order")
            .order("id"),
        ])
      : [{ data: [] }, { data: [] }];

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
    const { data: comboRows } = await supabase
      .from("combo_components")
      .select("combo_variant_id, component_variant_id, quantity_required")
      .in("combo_variant_id", comboVariantIds);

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
      const { data: compVars } = await supabase
        .from("product_variants")
        .select("id, stock_quantity")
        .in("id", compIds);
      for (const cv of compVars ?? []) {
        stockByVariant.set(cv.id, cv.stock_quantity);
      }
    }
  }

  const issues: string[] = [];
  const validLineInputs: Array<{
    variantId: string;
    productId: string;
    categoryId: string;
    baseUnitPrice: number;
    quantity: number;
    productName: string;
    variantName: string;
    sku: string;
  }> = [];

  for (const item of input.items) {
    const variant = variantMap.get(item.variantId);
    const product = variant ? productMap.get(variant.product_id) : undefined;
    if (!variant || !product || !variant.is_active || variant.selling_price === null) {
      issues.push("An item in your cart is no longer available.");
      continue;
    }

    if (
      product.requires_expiry &&
      getExpiryStatus(variant.expiry_date) === "expired"
    ) {
      issues.push(`${product.name} (${variant.name}) has expired.`);
      continue;
    }

    validLineInputs.push({
      variantId: variant.id,
      productId: product.id,
      categoryId: product.category_id,
      baseUnitPrice: variant.selling_price,
      quantity: item.quantity,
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

  const targetByDiscount = new Map<
    string,
    { productIds: string[]; categoryIds: string[] }
  >();
  for (const t of discountTargets ?? []) {
    const entry = targetByDiscount.get(t.discount_id) ?? {
      productIds: [],
      categoryIds: [],
    };
    if (t.product_id) entry.productIds.push(t.product_id);
    if (t.category_id) entry.categoryIds.push(t.category_id);
    targetByDiscount.set(t.discount_id, entry);
  }

  const discountRules: ActiveDiscountRule[] = (campaigns ?? []).map((c) => {
    const t = targetByDiscount.get(c.id);
    return {
      id: c.id,
      name: c.name,
      scope: c.scope,
      type: c.type,
      value: c.value,
      startsAt: c.starts_at,
      endsAt: c.ends_at,
      isActive: c.is_active,
      productIds: t?.productIds ?? [],
      categoryIds: t?.categoryIds ?? [],
    };
  });

  let couponRule: ActiveCouponRule | null = null;
  if (couponResult.data) {
    const c = couponResult.data;
    const { data: couponTargets } = c.applies_to_all
      ? { data: [] }
      : await supabase
          .from("coupon_targets")
          .select("*")
          .eq("coupon_id", c.id);

    couponRule = {
      id: c.id,
      code: c.code,
      name: c.name,
      type: c.type,
      value: c.value,
      minimumCartValue: c.minimum_cart_value,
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
    pickupEnabled: store?.pickup_enabled ?? true,
    homeDeliveryEnabled: store?.home_delivery_enabled ?? false,
    zone: zoneResult.data ?? null,
  });

  if (!delivery.eligible && delivery.reason) {
    issues.push(delivery.reason);
  }

  const lineMeta = new Map(validLineInputs.map((l) => [l.variantId, l]));
  const lineDetails = pricing.lines.map((line) => {
    const meta = lineMeta.get(line.variantId)!;
    const originalUnitPrice = variantMap.get(line.variantId)?.original_price ?? null;
    const { savingsPerUnit, percentOff } = getDisplayDiscount(
      line.baseUnitPrice, line.effectiveUnitPrice, originalUnitPrice,
    );
    return {
      variantId: line.variantId,
      productId: line.productId,
      productName: meta.productName,
      variantName: meta.variantName,
      sku: meta.sku,
      quantity: line.quantity,
      thumbnailUrl: imageByVariant.get(line.variantId) ?? imageByProduct.get(line.productId) ?? null,
      originalUnitPrice,
      sellingUnitPrice: line.baseUnitPrice,
      effectiveUnitPrice: line.effectiveUnitPrice,
      automaticDiscountName: line.automaticDiscountName,
      discountPercent: percentOff,
      savingsAmount: savingsPerUnit * line.quantity,
      lineTotal: line.lineTotal,
    };
  });

  return {
    pricing,
    totalSavings: lineDetails.reduce((sum, line) => sum + line.savingsAmount, pricing.couponDiscountTotal),
    delivery,
    grandTotal: pricing.finalSubtotal + delivery.deliveryCharge,
    orderingEnabled: store?.ordering_enabled ?? false,
    issues,
    lineDetails,
  };
}

export async function createWhatsappCheckout(input: CheckoutWhatsappInput) {
  const supabase = await createClient();
  const { data: store } = await supabase
    .from("public_store_settings")
    .select("*")
    .maybeSingle();

  if (!store?.ordering_enabled) {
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

  const validation = await validateCartOnServer(input);
  if (validation.issues.length > 0) {
    return {
      requiresReview: true as const,
      requiresStoreConfirmation: true as const,
      ...validation,
      message: null,
      whatsappUrl: null,
    };
  }

  if (
    input.acknowledgedTotal !== undefined &&
    input.acknowledgedTotal !== validation.grandTotal
  ) {
    return {
      requiresReview: true as const,
      requiresStoreConfirmation: true as const,
      ...validation,
      issues: [
        "Prices or delivery charges changed since your last preview. Please review the updated total.",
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
    couponCode: validation.pricing.couponCode,
    couponDiscountTotal: validation.pricing.couponDiscountTotal,
    deliveryCharge: validation.delivery.deliveryCharge,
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
