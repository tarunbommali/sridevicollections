import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProductEditor } from "@/features/products/components/product-editor";
import type { ProductWithVariants } from "@/features/products/service";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/features/images/components/image-uploader", () => ({ ImageUploader: () => null }));
afterEach(() => {
  vi.unstubAllGlobals();
  refresh.mockClear();
});

const product = {
  id: "product", name: "Bangles", status: "draft", type: "standard",
  variants: [
    { id: "first", sku: "VAR-1", name: "Default", is_active: true, selling_price: null, stock_quantity: null, selling_unit: "piece", low_stock_threshold: 3 },
    { id: "second", sku: "VAR-2", name: "Standard", is_active: true, selling_price: 99, stock_quantity: 5, selling_unit: "piece", low_stock_threshold: 5 },
  ],
} as ProductWithVariants;

it("rejects duplicate names, edits an existing variant, confirms removal and displays the saved publish status", async () => {
  const saved = { ...product.variants[0], name: "Small", original_price: 150, selling_price: 99, stock_quantity: 0 };
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { variant: saved } }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { product: { status: "published" } } }) });
  vi.stubGlobal("fetch", fetch);
  render(<ProductEditor categories={[]} initialProduct={product} />);
  expect(screen.getByRole("heading", { name: "Variants (2)" })).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Variant name/)).not.toBeInTheDocument();
  expect(screen.getByText("Low stock")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Edit variant Default (VAR-1)" }));
  const editor = within(screen.getByRole("dialog", { name: "Edit variant" }));
  expect(editor.getByLabelText("SKU")).toHaveAttribute("readonly");
  expect(editor.getByLabelText("SKU")).toHaveValue("VAR-1");
  expect(editor.queryByLabelText(/Expiry date/)).not.toBeInTheDocument();
  fireEvent.change(editor.getByLabelText(/Variant name/), { target: { value: " STANDARD " } });
  fireEvent.change(editor.getByLabelText(/Selling price/), { target: { value: "99" } });
  fireEvent.click(editor.getByRole("button", { name: "Save variant" }));
  expect(editor.getByRole("alert")).toHaveTextContent("name already exists");
  expect(fetch).not.toHaveBeenCalled();

  fireEvent.change(editor.getByLabelText(/Variant name/), { target: { value: "Small" } });
  fireEvent.change(editor.getByLabelText(/Original price/), { target: { value: "150" } });
  expect(editor.getByText("34% discount")).toBeVisible();
  fireEvent.change(editor.getByLabelText(/Stock quantity/), { target: { value: "0" } });
  fireEvent.click(editor.getByRole("button", { name: "Save variant" }));
  expect(await screen.findByRole("button", { name: "Edit variant Small (VAR-1)" })).toBeVisible();
  expect(fetch.mock.calls[0][0]).toBe("/api/v1/admin/variants/first");
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ stockQuantity: 0, originalPrice: 150, sellingPrice: 99 });
  expect(JSON.parse(fetch.mock.calls[0][1].body)).not.toHaveProperty("expiryDate");
  expect(screen.getByText("Out of stock")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Remove variant Standard (VAR-2)" }));
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(within(screen.getByRole("dialog", { name: "Remove variant" })).getByRole("button", { name: "Remove variant" }));
  expect(await screen.findByRole("heading", { name: "Variants (1)" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Edit variant Standard (VAR-2)" })).not.toBeInTheDocument();
  const remaining = screen.getByRole("button", { name: "Remove variant Small (VAR-1)" });
  expect(remaining).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(remaining);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(refresh).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  expect(await screen.findByRole("button", { name: "Unpublish" })).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Current status: published");
  expect(refresh).toHaveBeenCalledTimes(1);
});

it("adds a variant with a generated SKU and unknown stock, and keeps failed submissions open", async () => {
  const saved = { ...product.variants[0], id: "new", sku: "VAR-3", name: "Medium", selling_price: 150 };
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: false, json: async () => ({ success: false, error: { message: "Try saving again." } }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { variant: saved } }) });
  vi.stubGlobal("fetch", fetch);
  render(<ProductEditor categories={[]} initialProduct={{ ...product, requires_expiry: true }} />);

  fireEvent.click(screen.getByRole("button", { name: "Add variant" }));
  const editor = within(screen.getByRole("dialog", { name: "Add variant" }));
  expect(editor.getByLabelText("SKU")).toHaveValue("Generated on save");
  expect(editor.getByLabelText(/Expiry date/)).toHaveValue("");
  fireEvent.change(editor.getByLabelText(/Variant name/), { target: { value: "Medium" } });
  const selling = editor.getByLabelText<HTMLInputElement>(/Selling price/);
  const stock = editor.getByLabelText<HTMLInputElement>(/Stock quantity/);
  const add = editor.getByRole("button", { name: "Add variant" });
  expect(selling.validity.valueMissing).toBe(true);
  fireEvent.change(selling, { target: { value: "-1" } });
  expect(selling.validity.rangeUnderflow).toBe(true);
  fireEvent.change(stock, { target: { value: "-1" } });
  expect(stock.validity.rangeUnderflow).toBe(true);
  fireEvent.change(stock, { target: { value: "" } });
  fireEvent.change(selling, { target: { value: "150" } });
  fireEvent.change(editor.getByLabelText(/Original price/), { target: { value: "100" } });
  fireEvent.click(add);
  expect(editor.getByRole("alert")).toHaveTextContent("Selling price cannot exceed original price.");
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.change(editor.getByLabelText(/Original price/), { target: { value: "" } });
  fireEvent.click(add);
  expect(await editor.findByRole("alert")).toHaveTextContent("Try saving again.");
  expect(selling).toHaveValue(150);
  const payload = JSON.parse(fetch.mock.calls[0][1].body);
  expect(payload).toMatchObject({ stockQuantity: null, originalPrice: null, expiryDate: null, sellingPrice: 150 });
  expect(payload).not.toHaveProperty("sku");
  fireEvent.click(add);
  expect(await screen.findByRole("heading", { name: "Variants (3)" })).toBeVisible();
  expect(screen.getByText("VAR-3")).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(refresh).not.toHaveBeenCalled();
});
