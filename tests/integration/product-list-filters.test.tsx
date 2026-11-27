import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ProductList } from "@/features/products/components/product-list";
import type { CategoryRow } from "@/features/categories/service";
import type { ProductWithVariants } from "@/features/products/service";

const timestamps = { created_at: "2026-01-01", updated_at: "2026-01-01" };

function product(data: Pick<ProductWithVariants, "id" | "name" | "sku" | "category_id" | "status">): ProductWithVariants {
  return {
    ...timestamps,
    ...data,
    slug: data.id,
    description: null, brand: null, type: "standard",
    is_featured: false, is_best_deal: false, is_clearance: false, requires_expiry: false,
    published_at: null, archived_at: null, created_by: null, updated_by: null, variants: [],
  };
}

function category(id: string, name: string): CategoryRow {
  return {
    ...timestamps, id, name, slug: id, description: null,
    image_url: null, image_public_id: null, display_order: 0, is_active: true,
  };
}

it("combines category, status and SKU search and can return to all categories", () => {
  const products = [
    product({ id: "one", name: "Flower Vase", sku: "SLC-01", category_id: "decor", status: "draft" }),
    product({ id: "two", name: "Photo Frame", sku: "SLC-02", category_id: "decor", status: "published" }),
    product({ id: "three", name: "Gift Box", sku: "SLC-03", category_id: "gifts", status: "draft" }),
  ];
  const categories = [category("decor", "Home Decor"), category("gifts", "Gift Items")];
  render(<ProductList initialProducts={products} categories={categories} />);

  const categoryFilter = screen.getByLabelText("Filter by category");
  expect(categoryFilter).toHaveDisplayValue("All categories");
  fireEvent.change(categoryFilter, { target: { value: "decor" } });
  expect(screen.getByRole("link", { name: "Flower Vase" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "Gift Box" })).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Filter by status"), { target: { value: "draft" } });
  expect(screen.queryByRole("link", { name: "Photo Frame" })).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Search products"), { target: { value: "slc-03" } });
  expect(screen.getByText("No products found.")).toBeVisible();
  fireEvent.change(categoryFilter, { target: { value: "" } });
  expect(screen.getByRole("link", { name: "Gift Box" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "Flower Vase" })).not.toBeInTheDocument();
});
