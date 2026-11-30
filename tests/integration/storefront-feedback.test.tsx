import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OfflineBanner } from "@/components/feedback/offline-banner";
import { CatalogueImage } from "@/features/storefront/components/catalogue-image";
import { CartProvider, CART_STORAGE_KEY } from "@/features/cart/cart-context";
import { CartView } from "@/features/cart/components/cart-view";
import { CheckoutView } from "@/features/checkout/components/checkout-view";
import { OrderConfirmationProvider } from "@/features/checkout/components/order-confirmation";
import { ORDERS_KEY } from "@/features/checkout/local-orders";
import { CHECKOUT_CONTACT_KEY } from "@/features/checkout/contact-draft";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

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

  const phone = await screen.findByRole("textbox", { name: /Mobile number/ });
  const actions = screen.getByRole("group", { name: "Checkout actions" });
  expect(within(actions).queryByRole("link")).not.toBeInTheDocument();
  expect(within(actions).getByRole("button", { name: "Order on WhatsApp" })).toBeDisabled();
  fireEvent.change(phone, { target: { value: "1234567890" } });
  expect(await screen.findByRole("alert")).toHaveTextContent("We couldn’t check your cart");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Order on WhatsApp" })).toBeEnabled());
  expect(phone).toHaveValue("1234567890");
  fireEvent.click(screen.getByRole("button", { name: "Order on WhatsApp" }));
  expect(await screen.findByText("Price updated. Review the total.")).toBeVisible();
  expect(actions.parentElement).toContainElement(screen.getByRole("alert"));
  fireEvent.click(screen.getByRole("button", { name: "Order on WhatsApp" }));
  expect(JSON.parse(fetch.mock.calls[3][1].body)).toMatchObject({ acknowledgedTotal: 130, phone: "+911234567890" });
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
  const fetch = vi.fn(async (url: string, init?: RequestInit) => Response.json({
    success: true, data: url === "/api/v1/website-share" ? { offer: null } :
      init && JSON.parse(String(init.body)).phone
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
    const phone = await screen.findByRole("textbox", { name: /Mobile number/ });
    fireEvent.change(phone, { target: { value: "1234567890" } });
    const send = screen.getByRole("button", { name: "Order on WhatsApp" });
    await waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    fireEvent.click(send);
    return screen.findByRole("dialog", { name: "Did you send your order?" });
  }
  const initial = render(view);
  const pending = await launch();
  expect(within(pending).queryByRole("button", { name: "Share with friends" })).toBeNull();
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
  expect(screen.getByRole("heading", { name: "Good deals are worth sharing!" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Share with friends" }));
  const shareDialog = screen.getByRole("dialog", { name: "Share Sridevi Collections" });
  const shareLink = await within(shareDialog).findByRole("link", { name: "Share on WhatsApp" });
  const sharedText = new URL(shareLink.getAttribute("href")!).searchParams.get("text");
  expect(sharedText).toContain("I just sent an order to Sridevi Collections");
  expect(sharedText).not.toMatch(/SC-|1234567890|Test order message|Gift box|SAVE10/);
  expect(snapshots().map((entry: { status: string }) => entry.status)).toEqual(["cancelled", "sent"]);
  expect(sessionStorage.getItem(CHECKOUT_CONTACT_KEY)).toBeNull();
  reloaded.unmount();
  render(view);
  await screen.findByRole("textbox", { name: /Mobile number/ });
  expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).items).toEqual([
    { variantId: "one", quantity: 2 }, { variantId: "other", quantity: 2 },
  ]);
});

it("applies and removes coupons in Cart and shows applied savings read-only in Checkout", async () => {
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
  const view = render(<CartProvider><CartView /></CartProvider>);
  const input = await screen.findByRole("textbox", { name: "Coupon code" });
  const apply = screen.getByRole("button", { name: "Apply" });
  fireEvent.change(input, { target: { value: "wrong" } });
  fireEvent.click(apply);
  expect(await screen.findByRole("alert")).toHaveTextContent("invalid");
  fireEvent.change(input, { target: { value: "save10" } });
  fireEvent.click(apply);
  expect(await screen.findByText("Coupon discount (SAVE10)")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Remove coupon" }));
  await waitFor(() => expect(screen.queryByText("Coupon discount (SAVE10)")).not.toBeInTheDocument());
  fireEvent.change(input, { target: { value: "save10" } });
  fireEvent.click(apply);
  await screen.findByText("Coupon discount (SAVE10)");
  view.unmount();

  render(<CartProvider><OrderConfirmationProvider><CheckoutView zones={[]} pickupEnabled homeDeliveryEnabled={false} orderingEnabled /></OrderConfirmationProvider></CartProvider>);
  expect(await screen.findByText("Coupon discount (SAVE10)")).toBeVisible();
  expect(screen.getByText("Gift box")).toBeVisible();
  expect(screen.getByText("1 × ₹120")).toBeVisible();
  expect(screen.queryByText("Default", { exact: true })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Edit cart" })).toHaveAttribute("href", "/cart");
  expect(screen.queryByRole("textbox", { name: "Coupon code" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Remove coupon" })).not.toBeInTheDocument();
});

it("validates the phone before preparing an order and restores contact details after leaving checkout", async () => {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items: [{ variantId: "one", quantity: 1 }], couponCode: null }));
  const fetch = vi.fn().mockImplementation(async () => Response.json({ success: true, data: { ...preparedOrder, issues: [] } }));
  vi.stubGlobal("fetch", fetch);
  const checkout = <CartProvider><OrderConfirmationProvider><CheckoutView zones={[]} pickupEnabled homeDeliveryEnabled={false} orderingEnabled /></OrderConfirmationProvider></CartProvider>;
  const first = render(checkout);
  const phone = await screen.findByRole("textbox", { name: /Mobile number/ });
  expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  const button = screen.getByRole("button", { name: "Order on WhatsApp" });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.change(phone, { target: { value: "123" } });
  fireEvent.click(button);
  expect(screen.getByRole("alert")).toHaveTextContent("Enter a 10-digit mobile number.");
  expect(phone).toHaveFocus();
  expect(fetch).not.toHaveBeenCalledWith("/api/v1/checkout/whatsapp", expect.anything());

  fireEvent.change(phone, { target: { value: "+91 12345 67890" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Name (optional)" }), { target: { value: "Test shopper" } });
  const notesToggle = screen.getByText("Add order notes (optional)", { selector: "summary" });
  expect(notesToggle.closest("details")).not.toHaveAttribute("open");
  fireEvent.click(notesToggle);
  expect(notesToggle.closest("details")).toHaveAttribute("open");
  fireEvent.change(screen.getByRole("textbox", { name: "Add order notes (optional)" }), { target: { value: "Test note" } });
  first.unmount();
  render(checkout);
  expect(await screen.findByRole("textbox", { name: /Mobile number/ })).toHaveValue("1234567890");
  expect(screen.getByRole("textbox", { name: "Name (optional)" })).toHaveValue("Test shopper");
  expect(screen.getByRole("textbox", { name: "Add order notes (optional)" })).toHaveValue("Test note");
});

it("shows and submits a partial gift-pack quantity for an eligible line only", async () => {
  installDialogMethods();
  vi.spyOn(window, "open").mockReturnValue(null);
  const eligible = "11111111-1111-4111-8111-111111111111";
  const ineligible = "22222222-2222-4222-8222-222222222222";
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({
    items: [{ variantId: eligible, quantity: 3 }, { variantId: ineligible, quantity: 1 }], couponCode: null,
  }));
  const line = preparedOrder.lineDetails[0];
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
    const packCount = JSON.parse(String(init?.body)).items[0].giftPackQuantity ?? 0;
    return Response.json({ success: true, data: {
      ...preparedOrder, issues: [], delivery: { eligible: true, deliveryCharge: 0 },
      pricing: { ...preparedOrder.pricing, finalSubtotal: 480 },
      lineDetails: [
        { ...line, variantId: eligible, quantity: 3, giftPackingEligible: true, giftPackQuantity: packCount, lineTotal: 360 },
        { ...line, variantId: ineligible, productName: "Soap", giftPackingEligible: false },
      ],
      giftPacking: { unitPrice: 25, packCount, charge: packCount * 25 },
      grandTotal: 480 + packCount * 25,
    } });
  });
  vi.stubGlobal("fetch", fetch);
  const checkout = <CartProvider><OrderConfirmationProvider><CheckoutView zones={[]} pickupEnabled homeDeliveryEnabled={false} orderingEnabled /></OrderConfirmationProvider></CartProvider>;
  const first = render(checkout);
  const packs = await screen.findByRole("spinbutton", { name: "Packs for Gift box" });
  expect(packs).toHaveAttribute("max", "3");
  expect(screen.queryByRole("spinbutton", { name: "Packs for Soap" })).not.toBeInTheDocument();
  fireEvent.change(packs, { target: { value: "2" } });
  expect((await screen.findByText("Gift packing (2 packs)")).parentElement).toHaveTextContent("₹50");
  first.unmount();

  render(checkout);
  expect(await screen.findByRole("spinbutton", { name: "Packs for Gift box" })).toHaveValue(2);
  fireEvent.change(screen.getByRole("textbox", { name: /Mobile number/ }), { target: { value: "9876543210" } });
  const send = screen.getByRole("button", { name: "Order on WhatsApp" });
  await waitFor(() => expect(send).toBeEnabled());
  fireEvent.click(send);
  expect(await screen.findByRole("dialog", { name: "Did you send your order?" })).toBeVisible();
  const request = fetch.mock.calls.find(([url]) => url === "/api/v1/checkout/whatsapp");
  expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({
    items: [{ variantId: eligible, quantity: 3, giftPackQuantity: 2 }, { variantId: ineligible, quantity: 1 }],
    acknowledgedTotal: 530,
  });
});

it("supports delivery selection and focuses a missing address before preparing the order", async () => {
  installDialogMethods();
  vi.spyOn(window, "open").mockReturnValue(null);
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items: [{ variantId: "one", quantity: 1 }], couponCode: null }));
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
    const data = JSON.parse(String(init?.body));
    return Response.json({ success: true, data: {
      ...preparedOrder, issues: [], delivery: { eligible: true, deliveryCharge: data.fulfillment === "delivery" ? 10 : 0 },
      grandTotal: data.fulfillment === "delivery" ? 130 : 120,
    } });
  });
  vi.stubGlobal("fetch", fetch);
  const zone = { id: "test-zone", name: "Test area", minimum_order_amount: 0, delivery_charge: 10,
    free_delivery_threshold: null, is_active: true, display_order: 1, created_at: "", updated_at: "" };
  render(<CartProvider><OrderConfirmationProvider><CheckoutView zones={[zone]} pickupEnabled homeDeliveryEnabled orderingEnabled /></OrderConfirmationProvider></CartProvider>);
  fireEvent.click(await screen.findByRole("radio", { name: /Home delivery/ }));
  expect(screen.getByLabelText("Delivery area")).toHaveValue(zone.id);
  fireEvent.change(screen.getByRole("textbox", { name: /Mobile number/ }), { target: { value: "9876543210" } });
  const send = screen.getByRole("button", { name: "Order on WhatsApp" });
  await waitFor(() => expect(send).toBeEnabled());
  fireEvent.click(send);
  const address = screen.getByRole("textbox", { name: /Delivery address/ });
  expect(address).toHaveFocus();
  expect(screen.getByRole("alert")).toHaveTextContent("Enter your delivery address.");
  fireEvent.change(address, { target: { value: "Test delivery address" } });
  fireEvent.click(send);
  expect(await screen.findByRole("dialog", { name: "Did you send your order?" })).toBeVisible();
  const request = fetch.mock.calls.find(([url]) => url === "/api/v1/checkout/whatsapp");
  expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ fulfillment: "delivery", areaId: zone.id, address: "Test delivery address" });
});
