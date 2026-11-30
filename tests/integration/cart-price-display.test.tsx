import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CartProvider, CART_STORAGE_KEY } from "@/features/cart/cart-context";
import { CartView } from "@/features/cart/components/cart-view";
import { createWhatsappCheckout, validateCartOnServer } from "@/features/checkout/service";
import { cartValidationBody, useCartValidation } from "@/features/cart/use-cart-validation";
import { previewCartPrices } from "@/features/cart/price-preview";

const { from, router } = vi.hoisted(() => ({ from: vi.fn(), router: { push: vi.fn() } }));
vi.mock("@/lib/server", () => ({ createPublicClient: () => ({ from }) }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  localStorage.removeItem(CART_STORAGE_KEY);
  router.push.mockClear();
  vi.unstubAllGlobals();
});

it("prices eligible gift packs separately and checks changed offers, quantities and eligibility", async () => {
  const gift = { id: "gift", product_id: "gift-product", sku: "GIFT", name: "Standard",
    original_price: null, selling_price: 100, stock_quantity: 10, is_active: true };
  const products = [
    { id: gift.product_id, name: "Flower bouquet", type: "standard", gift_packing_eligible: true },
    { id: "plain-product", name: "Soap", type: "standard", gift_packing_eligible: false },
  ];
  const store = {
    pickup_enabled: true, home_delivery_enabled: true, ordering_enabled: true, store_name: "Fixture",
    whatsapp_number: "919876543210", gift_packing_fee: 25, gift_packing_free: false,
  };
  const fixtures: Record<string, unknown> = {
    products, public_store_settings: store,
    product_variants: [gift, { ...gift, id: "plain", product_id: "plain-product", sku: "PLAIN" }],
    delivery_zones: { name: "Test area", is_active: true, minimum_order_amount: 430, delivery_charge: 20, free_delivery_threshold: null },
  };
  from.mockImplementation((table: string) => {
    const result = { data: fixtures[table] ?? [], error: null };
    const query = {
      select: () => query, in: () => query, eq: () => query, order: () => query,
      maybeSingle: async () => result,
      then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
    };
    return query;
  });

  const input = {
    items: [{ variantId: "gift", quantity: 3, giftPackQuantity: 2 }, { variantId: "plain", quantity: 1 }],
    fulfillment: "pickup" as const, language: "en" as const, phone: "9876543210",
  };
  const paid = await createWhatsappCheckout(input);
  expect(paid).toMatchObject({
    requiresReview: false, grandTotal: 450, giftPacking: { unitPrice: 25, packCount: 2, charge: 50 },
    pricing: { finalSubtotal: 400 },
  });
  expect(paid.message).toContain("Quantity to gift-pack: 2");
  expect(paid.message).toContain("Gift packing (2 packs): ₹50");

  const delivery = await validateCartOnServer({ ...input, fulfillment: "delivery", areaId: "zone" });
  expect(delivery.delivery.eligible).toBe(false);

  store.gift_packing_free = true;
  const changed = await createWhatsappCheckout({ ...input, acknowledgedQuote: paid.quoteFingerprint, acknowledgedTotal: 450 });
  expect(changed).toMatchObject({ requiresReview: true, whatsappUrl: null, grandTotal: 400 });
  const free = await createWhatsappCheckout({ ...input, language: "te", acknowledgedQuote: changed.quoteFingerprint });
  expect(free).toMatchObject({ requiresReview: false, giftPacking: { unitPrice: 0, packCount: 2, charge: 0 } });
  expect(free.message).toContain("బహుమతిగా ప్యాక్ చేయాల్సిన సంఖ్య: 2");
  expect(free.message).toContain("గిఫ్ట్ ప్యాకింగ్ (2 ప్యాక్‌లు): ఉచితం");

  const differentFreeQuantity = await createWhatsappCheckout({
    ...input, items: [{ ...input.items[0], giftPackQuantity: 1 }, input.items[1]],
    acknowledgedQuote: free.quoteFingerprint, acknowledgedTotal: 400,
  });
  expect(differentFreeQuantity).toMatchObject({ requiresReview: true, reviewReason: "quote_changed", whatsappUrl: null });

  products[0].gift_packing_eligible = false;
  const unavailable = await createWhatsappCheckout(input);
  expect(unavailable).toMatchObject({ requiresReview: true, giftPacking: { packCount: 0 }, whatsappUrl: null });
  expect(unavailable.issues[0]).toContain("Gift packing is unavailable for Flower bouquet");
});

it.each(["products", "discount_campaigns", "discount_targets", "coupons", "public_store_settings"])(
  "fails closed when a required %s read fails",
  async (failedTable) => {
    from.mockImplementation((table: string) => {
      const error = table === failedTable ? { message: "Database unavailable" } : null;
      const row = table === "public_store_settings" ? { pickup_enabled: true }
        : table === "product_variants" ? [{ id: "variant", product_id: "product" }] : [];
      const result = { data: error ? null : row, error };
      const query = {
        select: () => query, in: () => query, eq: () => query, order: () => query,
        maybeSingle: async () => result,
        then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
      };
      return query;
    });
    await expect(validateCartOnServer({
      items: [{ variantId: "variant", quantity: 1 }], couponCode: "TEST", fulfillment: "pickup",
    })).rejects.toMatchObject({ code: "DB_ERROR", status: 503 });
  },
);

it("reuses a recent pickup preview on remount and refreshes it for a different quantity", async () => {
  const fetch = vi.fn().mockImplementation(() => Promise.resolve(Response.json({
    success: true, data: { issues: [] },
  })));
  vi.stubGlobal("fetch", fetch);
  const item = { variantId: "preview-test", quantity: 2, productId: "product" };
  const pickup = renderHook(() => useCartValidation(cartValidationBody([item], null)));
  await waitFor(() => expect(pickup.result.current.validated).toBeDefined());
  pickup.unmount();

  const checkout = renderHook(({ quantity }) => useCartValidation(
    cartValidationBody([{ ...item, quantity }], null, "pickup", "ignored-zone"),
  ), { initialProps: { quantity: 2 } });
  await waitFor(() => expect(checkout.result.current.validated).toBeDefined());
  expect(fetch).toHaveBeenCalledTimes(1);
  checkout.rerender({ quantity: 3 });
  await waitFor(() => expect(checkout.result.current.validated).toBeDefined());
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("shows a variant thumbnail and server-calculated prices, offer, and savings without changing the amount due", async () => {
  const image = "https://res.cloudinary.com/example/image/upload/variant.webp";
  const productImage = "https://res.cloudinary.com/example/image/upload/product.webp";
  const window = { starts_at: "2000-01-01T00:00:00Z", ends_at: "2100-01-01T00:00:00Z", is_active: true };
  const fixtures = {
    product_variants: [{ id: "variant", product_id: "product", sku: "SKU-1", name: "Standard",
      original_price: 150, selling_price: 100, stock_quantity: 5, is_active: true }],
    products: [{ id: "product", name: "Flower Bouquet", slug: "flower-bouquet", category_id: "category", type: "standard" }],
    product_images: [
      { product_id: "product", variant_id: null, secure_url: productImage },
      { product_id: "product", variant_id: "variant", secure_url: image },
    ],
    public_store_settings: { pickup_enabled: true },
    discount_campaigns: [{ id: "discount", scope: "store", name: "Weekend offer", type: "percentage", value: 10, ...window }],
    discount_targets: [],
    coupons: { id: "coupon", code: "SAVE10", name: "Save 10", type: "fixed_amount", value: 10,
      minimum_cart_value: 0, applies_to_all: true, ...window },
  };
  from.mockImplementation((table: keyof typeof fixtures) => {
    const result = { data: fixtures[table], error: null };
    const query = {
      select: () => query, in: () => query, eq: () => query, order: () => query,
      maybeSingle: async () => result,
      then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
    };
    return query;
  });
  const items = [{ variantId: "variant", quantity: 2 }];
  const data = await validateCartOnServer({ items, couponCode: "SAVE10", fulfillment: "pickup" });
  expect(data.lineDetails[0]).toMatchObject({
    productSlug: "flower-bouquet",
    thumbnailUrl: image, originalUnitPrice: 150, sellingUnitPrice: 100, effectiveUnitPrice: 90,
    discountPercent: 40, savingsAmount: 120, availableStock: 5, lineSubtotal: 180, lineTotal: 170,
  });
  expect(data.totalSavings).toBe(130);
  expect(data.grandTotal).toBe(170);
  expect(data.couponPreview).toMatchObject({ code: "SAVE10", type: "fixed_amount", value: 10 });
  expect(data.couponPreview).not.toHaveProperty("id");

  const targetedQuote = {
    ...data,
    lineDetails: [...data.lineDetails, { ...data.lineDetails[0], variantId: "other", productId: "other-product" }],
    couponPreview: { ...data.couponPreview!, type: "percentage" as const, value: 50, maximumDiscount: 50,
      minimumCartValue: 180, appliesToAll: false, productIds: ["product"] },
  };
  const mixedItems = [{ variantId: "variant", quantity: 2 }, { variantId: "other", quantity: 1 }];
  expect(previewCartPrices(targetedQuote, mixedItems, "SAVE10").pricing).toMatchObject({ finalSubtotal: 220, couponDiscountTotal: 50 });
  expect(previewCartPrices(targetedQuote, [{ variantId: "variant", quantity: 1 }], "SAVE10").pricing)
    .toMatchObject({ finalSubtotal: 90, couponDiscountTotal: 0 });
  expect(previewCartPrices(targetedQuote, mixedItems, null).pricing).toMatchObject({ finalSubtotal: 270, couponDiscountTotal: 0 });
  expect(previewCartPrices(targetedQuote, [{ variantId: "other", quantity: 3 }], "SAVE10").pricing)
    .toMatchObject({ finalSubtotal: 270, couponDiscountTotal: 0 });

  const updated = await validateCartOnServer({
    items: [{ variantId: "variant", quantity: 5 }],
    couponCode: "SAVE10",
    fulfillment: "pickup",
  });
  const firstUpdate = Promise.withResolvers<Response>();
  const secondUpdate = Promise.withResolvers<Response>();
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ success: true, data }))
    .mockReturnValueOnce(firstUpdate.promise)
    .mockReturnValueOnce(secondUpdate.promise)
    .mockResolvedValueOnce(Response.json({ success: true, data: updated }));
  vi.stubGlobal("fetch", fetch);
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({
    items,
    couponCode: "SAVE10",
  }));
  const { container } = render(<CartProvider><CartView /></CartProvider>);
  expect(await screen.findByText("₹90", { exact: true })).toBeVisible();
  const productLink = screen.getByRole("link", { name: "Flower Bouquet" });
  expect(productLink).toHaveAttribute("href", "/products/flower-bouquet");
  expect(productLink).toContainElement(container.querySelector("img"));
  expect(productLink).not.toContainElement(screen.getByRole("button", { name: "Increase quantity of Flower Bouquet" }));
  expect(screen.getByText("₹150").tagName).toBe("S");
  expect(screen.getByText("40% off")).toBeVisible();
  expect(screen.getByText("Item total").parentElement).toHaveTextContent("₹180");
  expect(screen.getByText("Total savings").parentElement).toHaveTextContent("₹130");
  expect(screen.getByText("Subtotal", { exact: true }).parentElement).toHaveTextContent("₹170");
  const purchasePanel = screen.getByRole("group", { name: "Cart purchase summary" });
  expect(within(purchasePanel).getByText("₹170")).toBeVisible();
  expect(within(purchasePanel).getByText("₹300").tagName).toBe("S");
  expect(purchasePanel).toHaveTextContent("You'll save ₹130 on this order");
  expect(container.querySelector("img")).toHaveAttribute("src", image);

  const increase = screen.getByRole("button", { name: "Increase quantity of Flower Bouquet" });
  fireEvent.click(increase);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  fireEvent.click(increase);
  fireEvent.click(increase);
  expect(increase.previousElementSibling).toHaveTextContent("5");
  expect(screen.getByRole("link", { name: "Flower Bouquet" })).toBe(productLink);
  expect(screen.getByText("Item total").parentElement).toHaveTextContent("₹450");
  expect(screen.getByText("Subtotal", { exact: true }).parentElement).toHaveTextContent("₹440");
  expect(purchasePanel).toHaveTextContent("You'll save ₹310 on this order");
  expect(within(purchasePanel).getByText("₹440")).toBeVisible();
  expect(screen.queryByText(/Updating totals/)).not.toBeInTheDocument();
  expect(screen.queryByText("Loading cart")).not.toBeInTheDocument();
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
  expect(JSON.parse(fetch.mock.calls[1][1].body).items[0].quantity).toBe(3);
  expect(JSON.parse(fetch.mock.calls[2][1].body).items[0].quantity).toBe(5);

  await act(async () => firstUpdate.resolve(Response.json({ success: true, data })));
  expect(within(purchasePanel).getByText("₹440")).toBeVisible();
  await act(async () => secondUpdate.resolve(new Response(null, { status: 500 })));
  expect(screen.getByRole("alert")).toHaveTextContent("We couldn’t check your cart");
  expect(within(purchasePanel).getByText("₹440")).toBeVisible();
  expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toBeEnabled());
  expect(purchasePanel).toHaveTextContent("You'll save ₹310 on this order");
  expect(within(purchasePanel).getByText("₹440")).toBeVisible();
  expect(increase.previousElementSibling).toHaveTextContent("5");
  expect(increase).toBeDisabled();
  expect(productLink).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Remove Flower Bouquet" }));
  expect(screen.getByText("Your cart is empty")).toBeVisible();
  expect(screen.queryByRole("group", { name: "Cart purchase summary" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Browse catalogue" })).toHaveAttribute("href", "/shop");
});

it("waits for a fresh checkout validation and leaves changed prices for review", async () => {
  const items = [{ variantId: "checkout-gate", quantity: 2, productId: "gate-product" }];
  const initial = {
    issues: [], unavailableLines: [], totalSavings: 0, grandTotal: 200, pricing: { finalSubtotal: 200 },
    lineDetails: [{ variantId: "checkout-gate", productId: "gate-product", productName: "Gift bag", variantName: "Default",
      sellingUnitPrice: 100, effectiveUnitPrice: 100, originalUnitPrice: null, availableStock: 4, quantity: 2, lineSubtotal: 200 }],
  };
  const updated = {
    ...initial, pricing: { ...initial.pricing, finalSubtotal: 240 }, grandTotal: 240,
    lineDetails: [{ ...initial.lineDetails[0], sellingUnitPrice: 120, effectiveUnitPrice: 120, lineSubtotal: 240 }],
  };
  const checkoutRequest = Promise.withResolvers<Response>();
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ success: true, data: initial }))
    .mockReturnValueOnce(checkoutRequest.promise)
    .mockResolvedValueOnce(Response.json({ success: true, data: {
      ...updated, issues: ["Pickup is not available."], delivery: { eligible: false, reason: "Pickup is not available." },
    } }));
  vi.stubGlobal("fetch", fetch);
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items, couponCode: null }));
  render(<CartProvider><CartView /></CartProvider>);
  const action = await screen.findByRole("button", { name: "Proceed to Checkout" });
  fireEvent.click(action);
  expect(action).toBeDisabled();
  expect(action).toHaveAttribute("aria-busy", "true");
  expect(router.push).not.toHaveBeenCalled();
  await act(async () => checkoutRequest.resolve(Response.json({ success: true, data: updated })));
  expect(screen.getByRole("status")).toHaveTextContent("A product price has changed");
  expect(within(screen.getByRole("group", { name: "Cart purchase summary" })).getByText("₹240")).toBeVisible();
  expect(router.push).not.toHaveBeenCalled();
  fireEvent.click(action);
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/checkout"));
  expect(fetch).toHaveBeenCalledTimes(3);
});
