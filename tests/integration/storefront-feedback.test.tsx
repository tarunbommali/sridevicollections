import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OfflineBanner } from "@/components/feedback/offline-banner";
import { CatalogueImage } from "@/features/storefront/components/catalogue-image";
import { CartProvider, CART_STORAGE_KEY } from "@/features/cart/cart-context";
import { CheckoutView } from "@/features/checkout/components/checkout-view";
import { OrderConfirmationProvider } from "@/features/checkout/components/order-confirmation";
import { ORDERS_KEY } from "@/features/checkout/local-orders";

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("announces when connectivity is lost and clears the notice on reconnect", () => {
  const online = vi.spyOn(window.navigator, "onLine", "get");
  online.mockReturnValue(true);
  render(<OfflineBanner />);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  online.mockReturnValue(false);
  act(() => window.dispatchEvent(new Event("offline")));
  expect(screen.getByRole("status")).toHaveTextContent("You’re offline");
  online.mockReturnValue(true);
  act(() => window.dispatchEvent(new Event("online")));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("shows a fallback when a catalogue image fails", () => {
  render(<CatalogueImage src="/missing.jpg" alt="Gift box" className="h-full" fallback="Image unavailable" />);
  fireEvent.error(screen.getByRole("img", { name: "Gift box" }));
  expect(screen.getByText("Image unavailable")).toBeVisible();
});

it("retries validation without losing form data, confirms a changed price, and allows manual copy", async () => {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items: [{ variantId: "one", quantity: 1 }], couponCode: null }));
  const preview = { issues: [], pricing: { finalSubtotal: 120 }, delivery: { deliveryCharge: 0 }, grandTotal: 120 };
  installDialogMethods();
  const fetch = vi.fn().mockRejectedValueOnce(new Error("Network down"))
    .mockResolvedValueOnce(Response.json({ success: true, data: preview }))
    .mockResolvedValueOnce(Response.json({ success: true, data: {
      ...preview, grandTotal: 130, requiresReview: true, reviewReason: "total_changed", issues: ["Price updated. Review the total."],
    } }))
    .mockResolvedValueOnce(Response.json({ success: true, data: {
      ...preparedOrder, requiresReview: false,
    } }));
  vi.stubGlobal("fetch", fetch);
  vi.spyOn(window, "open").mockReturnValue(null);
  render(<CartProvider><OrderConfirmationProvider><CheckoutView zones={[]} pickupEnabled homeDeliveryEnabled={false} orderingEnabled /></OrderConfirmationProvider></CartProvider>);

  const phone = await screen.findByRole("textbox", { name: /WhatsApp \/ Mobile Number/ });
  const actions = screen.getByRole("group", { name: "Checkout actions" });
  expect(within(actions).getByRole("link", { name: "Back to cart" })).toHaveAttribute("href", "/cart");
  expect(within(actions).getByRole("button", { name: "Send Order on WhatsApp" })).toBeDisabled();
  fireEvent.change(phone, { target: { value: "1234567890" } });
  expect(await screen.findByRole("alert")).toHaveTextContent("We couldn’t check your cart");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Send Order on WhatsApp" })).toBeEnabled());
  expect(phone).toHaveValue("1234567890");
  fireEvent.click(screen.getByRole("button", { name: "Send Order on WhatsApp" }));
  expect(await screen.findByText("Price updated. Review the total.")).toBeVisible();
  expect(actions.parentElement).toContainElement(screen.getByRole("alert"));
  fireEvent.click(screen.getByRole("button", { name: "Send Order on WhatsApp" }));
  expect(JSON.parse(fetch.mock.calls[3][1].body).acknowledgedTotal).toBe(130);
  expect(await screen.findByRole("link", { name: "Open WhatsApp again" })).toHaveAttribute("href", expect.stringContaining("https://wa.me/123?text="));
  fireEvent.click(screen.getByRole("button", { name: "Copy order message" }));
  expect((await screen.findByRole("textbox", { name: "Select and copy your order message" }) as HTMLTextAreaElement).value).toContain("Test order message");
});

const preparedOrder = {
  whatsappUrl: "https://wa.me/123",
  message: "Test order message",
  pricing: { finalSubtotal: 120, subtotalAfterAutomaticDiscount: 130, couponCode: "SAVE10", couponDiscountTotal: 10 },
  totalSavings: 30,
  grandTotal: 130,
  delivery: { deliveryCharge: 10 },
  lineDetails: [{
    variantId: "one", productId: "product", productName: "Gift box", variantName: "Default",
    sku: "ONE", quantity: 1, thumbnailUrl: null, originalUnitPrice: 150,
    sellingUnitPrice: 120, effectiveUnitPrice: 120, lineTotal: 120,
  }],
};

function installDialogMethods() {
  vi.stubGlobal("HTMLDialogElement", window.HTMLDialogElement);
  Object.defineProperties(window.HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.setAttribute("open", ""); } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute("open"); } },
  });
}

it("restores pending confirmation, preserves the cart on cancellation, and removes only sent quantities once", async () => {
  installDialogMethods();
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => Response.json({
    success: true, data: init && JSON.parse(String(init.body)).phone
      ? preparedOrder : { ...preparedOrder, issues: [], grandTotal: 130 },
  }));
  vi.stubGlobal("fetch", fetch);
  const cartItems = [{ variantId: "one", quantity: 3 }, { variantId: "other", quantity: 2 }];
  localStorage.setItem(ORDERS_KEY, "{malformed");
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items: cartItems, couponCode: null }));
  const view = <CartProvider><OrderConfirmationProvider>
    <CheckoutView zones={[]} pickupEnabled homeDeliveryEnabled={false} orderingEnabled />
  </OrderConfirmationProvider></CartProvider>;
  async function launch() {
    const phone = await screen.findByRole("textbox", { name: /WhatsApp \/ Mobile Number/ });
    fireEvent.change(phone, { target: { value: "1234567890" } });
    const send = screen.getByRole("button", { name: "Send Order on WhatsApp" });
    await waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    fireEvent.click(send);
    return screen.findByRole("dialog", { name: "Did you send your order?" });
  }
  const initial = render(view);
  const pending = await launch();
  expect(open).toHaveBeenCalledOnce();
  const snapshots = () => JSON.parse(localStorage.getItem(ORDERS_KEY) ?? "[]");
  expect(snapshots()).toHaveLength(1);
  expect(snapshots()[0].pricing).toMatchObject({ couponCode: "SAVE10", couponDiscount: 10, totalSavings: 30, grandTotal: 130 });
  const reference = snapshots()[0].orderReference;
  expect(new URL(String(open.mock.calls[0][0])).searchParams.get("text")).toContain(reference);
  expect(localStorage.getItem(ORDERS_KEY)).not.toContain("1234567890");
  fireEvent.click(within(pending).getByRole("button", { name: "Close confirmation" }));
  expect(within(screen.getByRole("group", { name: "Checkout actions" }))
    .getByRole("button", { name: "Review WhatsApp confirmation" })).toHaveAttribute("type", "button");
  expect(snapshots()[0].status).toBe("pending");
  expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).items).toEqual(cartItems);
  initial.unmount();

  const reloaded = render(view);
  const restored = await screen.findByRole("dialog", { name: "Did you send your order?" });
  expect(within(restored).getByText(reference)).toBeVisible();
  expect(within(restored).getByRole("link", { name: "Open WhatsApp again" })).toBeVisible();
  fireEvent.click(within(restored).getByRole("button", { name: "No, I cancelled the order" }));
  expect(snapshots()[0].status).toBe("cancelled");
  expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).items).toEqual(cartItems);
  const next = await launch();
  const sent = within(next).getByRole("button", { name: "Yes, order sent" });
  fireEvent.click(sent);
  fireEvent.click(sent);
  expect(await screen.findByRole("heading", { name: "Order message sent!" })).toBeVisible();
  expect(snapshots().map((entry: { status: string }) => entry.status)).toEqual(["cancelled", "sent"]);
  reloaded.unmount();
  render(view);
  await screen.findByRole("textbox", { name: /WhatsApp \/ Mobile Number/ });
  expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).items).toEqual([
    { variantId: "one", quantity: 2 }, { variantId: "other", quantity: 2 },
  ]);
});

it("revalidates coupon application and removal in checkout and presents an invalid-code error", async () => {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items: [{ variantId: "one", quantity: 1 }], couponCode: null }));
  vi.stubGlobal("fetch", vi.fn(async (_url: string, options: RequestInit) => {
    const { couponCode } = JSON.parse(String(options.body));
    const valid = couponCode === "SAVE10";
    const couponError = couponCode && !valid ? "This coupon is invalid or no longer available." : null;
    return Response.json({ success: true, data: {
      ...preparedOrder, issues: couponError ? [couponError] : [],
      pricing: { ...preparedOrder.pricing, couponCode: valid ? couponCode : null,
        couponDiscountTotal: valid ? 10 : 0, finalSubtotal: valid ? 120 : 130, couponError },
      grandTotal: valid ? 130 : 140,
    } });
  }));
  render(<CartProvider><OrderConfirmationProvider><CheckoutView zones={[]} pickupEnabled homeDeliveryEnabled={false} orderingEnabled /></OrderConfirmationProvider></CartProvider>);
  const input = await screen.findByRole("textbox", { name: "Have a coupon code?" });
  const apply = screen.getByRole("button", { name: "Apply" });
  fireEvent.change(input, { target: { value: "wrong" } });
  fireEvent.click(apply);
  expect(await screen.findByRole("alert")).toHaveTextContent("invalid");
  fireEvent.change(input, { target: { value: "save10" } });
  fireEvent.click(apply);
  expect(await screen.findByText("Coupon discount (SAVE10)")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Remove coupon" }));
  await waitFor(() => expect(screen.queryByText("Coupon discount (SAVE10)")).not.toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole("button", { name: "Send Order on WhatsApp" })).toBeEnabled());
});
