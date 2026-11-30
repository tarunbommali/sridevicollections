import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { InventoryManager } from "@/features/inventory/components/inventory-manager";
import type { InventoryItemSummary } from "@/features/inventory/service";

const item: InventoryItemSummary = {
  variantId: "variant-1", productId: "product-1", productName: "Garden bouquet", productSku: "FLOWER-1",
  productType: "standard", productStatus: "draft", variantName: "Default", variantSku: "FL-V1",
  stockQuantity: 5, lowStockThreshold: 2, isLowStock: false, requiresExpiry: false, expiryDate: null,
  expiryStatus: "none", categoryId: "flowers", categoryName: "Flowers", thumbnailUrl: null, sellingUnit: "piece",
};
const unknown = { ...item, variantId: "variant-2", productName: "Velvet ties", productSku: "TIES-1",
  variantName: "Pink", variantSku: "TIE-V1", categoryId: "accessories", categoryName: "Accessories", stockQuantity: null };
const low = { ...item, variantId: "variant-3", productName: "Rose bouquet", variantSku: "FL-V2",
  stockQuantity: 2, isLowStock: true };

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.setAttribute("open", ""); } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute("open"); } },
  });
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("combines search, category, and stock filters and paginates 25 variants", () => {
  const more = Array.from({ length: 24 }, (_, index) => ({
    ...item, variantId: `extra-${index}`, productName: `Other product ${index}`, variantSku: `EXTRA-${index}`,
  }));
  render(<InventoryManager initialItems={[item, unknown, low, ...more]} />);
  expect(screen.getByText("Showing 1–25 of 27 matching items")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("Showing 26–27 of 27 matching items")).toBeVisible();
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "bouquet" } });
  fireEvent.change(screen.getByLabelText("Category", { selector: "select" }), { target: { value: "flowers" } });
  fireEvent.click(screen.getByRole("button", { name: "Low stock, 1" }));
  expect(screen.getByText("Rose bouquet")).toBeVisible();
  expect(screen.queryByText("Garden bouquet")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));
  fireEvent.change(search, { target: { value: "ties-1" } });
  expect(screen.getByText("Velvet ties")).toBeVisible();
  expect(screen.queryByText("Rose bouquet")).not.toBeInTheDocument();
  fireEvent.change(search, { target: { value: "FL-V1" } });
  expect(screen.getByText("Garden bouquet")).toBeVisible();
});

it("filters unassigned products separately from all categories on mobile and desktop", () => {
  const unassigned = { ...unknown, categoryId: "", categoryName: "Unassigned" };
  const anotherUnassigned = { ...unassigned, variantId: "variant-4", productName: "Gift wrap" };
  const consoleError = vi.spyOn(console, "error");
  render(<InventoryManager initialItems={[item, unassigned, anotherUnassigned]} />);

  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  const dialog = within(screen.getByRole("dialog", { name: "Filters" }));
  const all = dialog.getByRole("button", { name: "All categories" });
  const option = dialog.getByRole("button", { name: "Unassigned" });
  expect(all).toHaveAttribute("aria-pressed", "true");
  expect(option).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(option);
  fireEvent.click(dialog.getByRole("button", { name: "Apply filters" }));
  expect(screen.queryByText("Garden bouquet")).not.toBeInTheDocument();
  expect(screen.getByText("Velvet ties")).toBeVisible();
  expect(screen.getByText("Gift wrap")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Remove Unassigned filter" }));
  expect(screen.getByText("Garden bouquet")).toBeVisible();

  const select = screen.getByLabelText("Category", { selector: "select" });
  const unassignedOption = within(select).getByRole<HTMLOptionElement>("option", { name: "Unassigned" });
  expect(unassignedOption.value).not.toBe("");
  fireEvent.change(select, { target: { value: unassignedOption.value } });
  expect(screen.queryByText("Garden bouquet")).not.toBeInTheDocument();
  fireEvent.change(select, { target: { value: "" } });
  expect(screen.getByText("Garden bouquet")).toBeVisible();
  expect(consoleError.mock.calls.some(([message]) => String(message).includes("same key"))).toBe(false);
});

it("previews additions and removals, prevents negative stock, and submits an absolute correction", async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ success: true, data: { movements: [] } }))
    .mockResolvedValueOnce(Response.json({ success: true, data: { items: [{ ...item, stockQuantity: 2 }] } }));
  vi.stubGlobal("fetch", fetch);
  render(<InventoryManager initialItems={[item]} />);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Garden" } });
  fireEvent.click(screen.getByRole("button", { name: "Garden bouquet" }));
  const dialog = within(screen.getByRole("dialog", { name: "Adjust stock" }));
  expect(dialog.getByLabelText("Counted quantity")).toHaveValue(5);
  expect(dialog.getByRole("button", { name: "Update stock" })).toBeDisabled();
  fireEvent.click(dialog.getByRole("radio", { name: "Add stock" }));
  expect(dialog.getByLabelText("Quantity", { exact: true })).toHaveValue(null);
  fireEvent.change(dialog.getByLabelText("Quantity", { exact: true }), { target: { value: "6" } });
  expect(dialog.getByRole("status")).toHaveTextContent("5 → 11");
  fireEvent.click(dialog.getByRole("radio", { name: "Remove stock" }));
  expect(dialog.getByRole("status")).toHaveTextContent("not enough stock");
  expect(dialog.getByRole("button", { name: "Update stock" })).toBeDisabled();
  fireEvent.click(dialog.getByRole("radio", { name: "Correct stock" }));
  expect(dialog.getByLabelText("Counted quantity")).toHaveValue(5);
  fireEvent.change(dialog.getByLabelText("Counted quantity"), { target: { value: "2" } });
  expect(dialog.getByRole("status")).toHaveTextContent("5 → 2");
  fireEvent.click(dialog.getByRole("button", { name: "Update stock" }));
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ mode: "count", expectedQuantity: 5, quantity: 2 });
  await screen.findByText("Stock updated.");
  expect(await screen.findByText("2 pieces")).toBeVisible();
  expect(screen.getByRole("searchbox")).toHaveValue("Garden");
});

it("sets opening stock to zero and prevents duplicate submissions while saving", async () => {
  let resolve!: (response: Response) => void;
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(() => new Promise<Response>((done) => { resolve = done; }));
  vi.stubGlobal("fetch", fetch);
  render(<InventoryManager initialItems={[unknown]} />);
  fireEvent.click(screen.getByRole("button", { name: "Set opening stock" }));
  const dialog = within(screen.getByRole("dialog", { name: "Set opening stock" }));
  expect(dialog.getByText("Stock not set")).toBeVisible();
  expect(dialog.getByLabelText("Counted quantity")).toHaveValue(null);
  fireEvent.change(dialog.getByLabelText("Counted quantity"), { target: { value: "0" } });
  const submit = dialog.getByRole("button", { name: "Update stock" });
  fireEvent.click(submit);
  fireEvent.click(submit);
  expect(fetch).toHaveBeenCalledOnce();
  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toMatchObject({ mode: "count", expectedQuantity: null, quantity: 0 });
  expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
  resolve(Response.json({ success: false, error: { message: "Save rejected" } }, { status: 400 }));
  expect(await dialog.findByRole("alert")).toHaveTextContent("Save rejected");
  expect(screen.getByRole("dialog")).toBeVisible();
});

it("keeps the request ID when retrying an uncertain save and loads history for the chosen variant", async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new Error("Connection dropped"))
    .mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(Response.json({ success: true, data: { items: [item] } }))
    .mockResolvedValueOnce(Response.json({ success: true, data: { movements: [{
      id: "movement", created_at: "2026-11-27T09:00:00Z", previous_quantity: 5, new_quantity: 4,
      quantity_change: -1, reason: "damaged", notes: "Broken stem", adjustedBy: "Shop owner",
    }] } }));
  vi.stubGlobal("fetch", fetch);
  render(<InventoryManager initialItems={[item]} />);
  fireEvent.click(screen.getByRole("button", { name: "Adjust stock" }));
  fireEvent.click(screen.getByRole("radio", { name: "Remove stock" }));
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "damaged" } });
  fireEvent.change(screen.getByLabelText("Quantity", { exact: true }), { target: { value: "1" } });
  fireEvent.click(screen.getByRole("button", { name: "Update stock" }));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Retry update" }));
  expect(fetch.mock.calls[1][1].body).toBe(fetch.mock.calls[0][1].body);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ quantityChange: -1, reason: "damaged" });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: "View history" }));
  expect(await screen.findByText("Broken stem")).toBeVisible();
  expect(screen.getByText("Adjusted by Shop owner")).toBeVisible();
  expect(fetch.mock.calls[3][0]).toContain("variantId=variant-1");
});
