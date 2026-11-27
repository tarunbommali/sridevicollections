import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProductEditor } from "@/features/products/components/product-editor";
import type { ProductWithVariants } from "@/features/products/service";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/features/images/components/image-uploader", () => ({ ImageUploader: () => null }));
afterEach(() => vi.unstubAllGlobals());

const product = {
  id: "product", name: "Bangles", status: "draft", type: "standard",
  variants: [
    { id: "first", sku: "VAR-1", name: "Default", is_active: true, selling_price: null, stock_quantity: null, selling_unit: "piece" },
    { id: "second", sku: "VAR-2", name: "Standard", is_active: true, selling_price: 99, stock_quantity: 5, selling_unit: "piece" },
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

  fireEvent.click(screen.getByRole("button", { name: "Edit variant Default (VAR-1)" }));
  fireEvent.change(screen.getByLabelText("Variant name"), { target: { value: " STANDARD " } });
  fireEvent.click(screen.getByRole("button", { name: "Save Variant" }));
  expect(screen.getByRole("alert")).toHaveTextContent("name already exists");
  expect(fetch).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("Variant name"), { target: { value: "Small" } });
  fireEvent.change(screen.getByLabelText("Variant original price"), { target: { value: "150" } });
  fireEvent.change(screen.getByLabelText("Variant selling price"), { target: { value: "99" } });
  fireEvent.change(screen.getByLabelText("Variant stock quantity"), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Variant" }));
  expect(await screen.findByRole("button", { name: "Edit variant Small (VAR-1)" })).toBeVisible();
  expect(fetch.mock.calls[0][0]).toBe("/api/v1/admin/variants/first");
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ stockQuantity: 0, originalPrice: 150, sellingPrice: 99 });

  fireEvent.click(screen.getByRole("button", { name: "Remove variant Standard (VAR-2)" }));
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(within(screen.getByRole("group", { name: "Confirm variant removal" })).getByRole("button", { name: "Confirm removal" }));
  expect(await screen.findByRole("button", { name: "Publish" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Edit variant Standard (VAR-2)" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  expect(await screen.findByRole("button", { name: "Unpublish" })).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Current status: published");
  expect(refresh).toHaveBeenCalledTimes(3);
});
