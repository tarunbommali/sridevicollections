import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CartProvider, CART_STORAGE_KEY } from "@/features/cart/cart-context";
import { CartView } from "@/features/cart/components/cart-view";
import { validateCartOnServer } from "@/features/checkout/service";
import { cartValidationBody, useCartValidation } from "@/features/cart/use-cart-validation";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/server", () => ({ createPublicClient: () => ({ from }) }));

afterEach(() => {
  localStorage.removeItem(CART_STORAGE_KEY);
  vi.unstubAllGlobals();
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
  expect(container.querySelector("img")).toHaveAttribute("src", image);

  const increase = screen.getByRole("button", { name: "Increase quantity of Flower Bouquet" });
  fireEvent.click(increase);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  fireEvent.click(increase);
  fireEvent.click(increase);
  expect(increase.previousElementSibling).toHaveTextContent("5");
  expect(screen.getByRole("link", { name: "Flower Bouquet" })).toBe(productLink);
  expect(screen.getByText("Subtotal", { exact: true }).parentElement).toHaveTextContent("₹170");
  expect(screen.getByRole("status")).toHaveTextContent("Updating totals");
  expect(screen.queryByText("Loading cart")).not.toBeInTheDocument();
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
  expect(JSON.parse(fetch.mock.calls[1][1].body).items[0].quantity).toBe(3);
  expect(JSON.parse(fetch.mock.calls[2][1].body).items[0].quantity).toBe(5);

  await act(async () => firstUpdate.resolve(Response.json({ success: true, data })));
  expect(screen.getByRole("status")).toHaveTextContent("Updating totals");
  await act(async () => secondUpdate.resolve(new Response(null, { status: 500 })));
  expect(screen.getByRole("status")).toHaveTextContent("Last checked subtotal");
  expect(screen.getByText("Subtotal", { exact: true }).parentElement).toHaveTextContent("₹170");

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.getByText("Subtotal", { exact: true }).parentElement).toHaveTextContent("₹440"));
  expect(increase.previousElementSibling).toHaveTextContent("5");
  expect(increase).toBeDisabled();
  expect(productLink).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Remove Flower Bouquet" }));
  expect(screen.getByText("Your cart is empty")).toBeVisible();
  expect(screen.getByRole("link", { name: "Browse catalogue" })).toHaveAttribute("href", "/shop");
});
