import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { ProductList } from "@/features/products/components/product-list";
import { InventoryManager } from "@/features/inventory/components/inventory-manager";
import type { CategoryRow } from "@/features/categories/service";
import type { ProductWithVariants } from "@/features/products/service";
import type { InventoryItemSummary } from "@/features/inventory/service";

const timestamps = { created_at: "2026-01-01", updated_at: "2026-01-01" };

function makeCategory(id: string, name: string): CategoryRow {
  return {
    ...timestamps,
    id,
    name,
    slug: id,
    description: null,
    image_url: null,
    image_public_id: null,
    display_order: 0,
    is_active: true,
  };
}

function makeProduct(data: Pick<ProductWithVariants, "id" | "name" | "sku" | "category_id" | "status">): ProductWithVariants {
  return {
    ...timestamps,
    ...data,
    slug: data.id,
    description: null,
    brand: null,
    type: "standard",
    is_featured: false,
    gift_packing_eligible: false,
    is_best_deal: false,
    is_clearance: false,
    requires_expiry: false,
    published_at: null,
    archived_at: null,
    created_by: null,
    updated_by: null,
    variants: [],
  };
}

const inventoryBase: InventoryItemSummary = {
  variantId: "v1",
  productId: "p1",
  productName: "Silk Bangles",
  productSku: "SLC-001",
  productType: "standard",
  productStatus: "published",
  variantName: "Default",
  variantSku: "SLC-001-V001",
  stockQuantity: 5,
  lowStockThreshold: 2,
  isLowStock: false,
  requiresExpiry: false,
  expiryDate: null,
  expiryStatus: "none",
  categoryId: "jewellery",
  categoryName: "Jewellery",
  thumbnailUrl: null,
  sellingUnit: "piece",
};

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute("open", "");
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute("open");
      },
    },
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  document.body.style.overflow = "";
});

it("applies, discards on close, clears draft, and removes filter chips in Products", () => {
  const categories = [makeCategory("jewellery", "Jewellery"), makeCategory("gifts", "Gift Items")];
  const products = [
    makeProduct({ id: "p1", name: "Gold Bangles", sku: "SLC-01", category_id: "jewellery", status: "published" }),
    makeProduct({ id: "p2", name: "Gift Box", sku: "SLC-02", category_id: "gifts", status: "draft" }),
  ];

  render(<ProductList initialProducts={products} categories={categories} />);

  // Open bottom sheet, select Jewellery, then close without applying -> list unchanged
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Jewellery" }));
  expect(screen.getByRole("link", { name: "Gift Box" })).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Close filters" }));
  expect(screen.getByRole("link", { name: "Gift Box" })).toBeInTheDocument();

  // Reopen, select Jewellery + Published, apply -> updates list and shows chips
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  const reopened = screen.getByRole("dialog");
  fireEvent.click(within(reopened).getByRole("button", { name: "Jewellery" }));
  fireEvent.click(within(reopened).getByRole("button", { name: "Product status" }));
  fireEvent.click(within(reopened).getByRole("button", { name: "Published" }));
  fireEvent.click(within(reopened).getByRole("button", { name: "Apply filters" }));

  expect(screen.getByRole("button", { name: "Filters (2)" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Gold Bangles" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Gift Box" })).not.toBeInTheDocument();

  // Removing chips immediately restores unfiltered results
  fireEvent.click(screen.getByRole("button", { name: "Remove Jewellery filter" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove Published filter" }));
  expect(screen.getByRole("link", { name: "Gift Box" })).toBeInTheDocument();
});

it("syncs Inventory summary card selection with FilterBottomSheet and chips", () => {
  const outItem: InventoryItemSummary = {
    ...inventoryBase,
    variantId: "v2",
    productId: "p2",
    productName: "Gift Hamper",
    productSku: "SLC-002",
    variantSku: "SLC-002-V001",
    stockQuantity: 0,
    categoryId: "gifts",
    categoryName: "Gift Items",
  };

  render(<InventoryManager initialItems={[inventoryBase, outItem]} />);

  fireEvent.click(screen.getByRole("button", { name: "Out of stock, 1" }));
  expect(screen.getByRole("button", { name: "Filters (1)" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Remove Out of stock filter" })).toBeInTheDocument();

  // Open sheet and confirm Stock status reflects Out of stock
  fireEvent.click(screen.getByRole("button", { name: "Filters (1)" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Stock status" }));
  expect(within(dialog).getByRole("button", { name: "Out of stock" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(within(dialog).getByRole("button", { name: "Clear all" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Apply filters" }));
  expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
});
