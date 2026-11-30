import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProductList } from "@/features/products/components/product-list";
import type { CategoryRow } from "@/features/categories/service";
import type { ProductWithVariants } from "@/features/products/service";

afterEach(() => vi.unstubAllGlobals());

const timestamps = { created_at: "2026-01-01", updated_at: "2026-01-01" };

function product(data: Pick<ProductWithVariants, "id" | "name" | "sku" | "category_id" | "status">): ProductWithVariants {
  return {
    ...timestamps,
    ...data,
    slug: data.id,
    description: null, brand: null, type: "standard",
    is_featured: false, is_best_deal: false, is_clearance: false, requires_expiry: false,
    gift_packing_eligible: false,
    published_at: null, archived_at: null, created_by: null, updated_by: null, variants: [],
  };
}

function category(id: string, name: string): CategoryRow {
  return {
    ...timestamps, id, name, slug: id, description: null,
    image_url: null, image_public_id: null, display_order: 0, is_active: true,
  };
}

it("links a saved cover and a missing-cover placeholder to their own galleries", () => {
  const first = product({ id: "one", name: "Flower Vase", sku: "SLC-01", category_id: null, status: "draft" });
  const second = product({ id: "two", name: "Photo Frame", sku: "SLC-02", category_id: null, status: "published" });
  first.cover_images = [{ secure_url: "https://res.cloudinary.com/test/image/upload/v123/vase.jpg" }];
  render(<ProductList initialProducts={[first, second]} categories={[]} />);
  expect(within(screen.getByRole("tablist", { name: "Products sections" })).getAllByRole("tab")
    .map((tab) => tab.textContent?.trim())).toEqual(["Products", "Import", "Product Gallery"]);
  const region = screen.getByRole("region", { name: "Product table" });
  expect(region).toHaveAttribute("tabindex", "0");
  expect(region).toHaveClass("md:overflow-auto");
  const cover = within(region).getByRole("link", { name: "Open photos for Flower Vase" });
  expect(cover).toHaveAttribute("href", "/admin/products/one/edit#product-images");
  expect(cover.querySelector("img")).toHaveAttribute("src", "https://res.cloudinary.com/test/image/upload/c_scale,w_96/f_auto/q_auto/v123/vase.jpg");
  const placeholder = within(region).getByRole("link", { name: "Open photos for Photo Frame" });
  expect(placeholder).toHaveAttribute("href", "/admin/products/two/edit#product-images");
  expect(placeholder.querySelector("img")).toBeNull();
});

it("combines category, status and SKU search and can return to all categories", () => {
  const products = [
    product({ id: "one", name: "Flower Vase", sku: "SLC-01", category_id: "decor", status: "draft" }),
    product({ id: "two", name: "Photo Frame", sku: "SLC-02", category_id: "decor", status: "published" }),
    product({ id: "three", name: "Gift Box", sku: "SLC-03", category_id: "gifts", status: "draft" }),
  ];
  const categories = [category("decor", "Home Decor"), category("gifts", "Gift Items")];
  products[2].variants.push({
    ...timestamps,
    id: "variant-three", product_id: "three", sku: "SLC-03-V001", name: "Default",
    attributes: {}, selling_price: null, import_image_filename: null, purchase_cost: null,
    original_price: null, stock_quantity: null, selling_unit: "piece", units_per_pack: 1,
    low_stock_threshold: 3, expiry_date: null, is_default: true, is_active: true,
  });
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

  fireEvent.change(screen.getByLabelText("Search products"), { target: { value: "  slc-03-v001  " } });
  expect(screen.getByRole("link", { name: "Gift Box" })).toBeVisible();
  fireEvent.change(categoryFilter, { target: { value: "decor" } });
  expect(screen.getByText("No products found.")).toBeVisible();
});

it("separates Products and Import tabs and exposes Download Excel dropdown", async () => {
  const products = [
    product({ id: "one", name: "Flower Vase", sku: "SLC-01", category_id: "decor", status: "draft" }),
  ];
  const categories = [category("decor", "Home Decor")];
  render(<ProductList initialProducts={products} categories={categories} />);

  // Products tab is active by default; Import controls are hidden
  expect(screen.getByRole("tab", { name: "Products" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("link", { name: "Flower Vase" })).toBeVisible();
  expect(screen.queryByText("Drag and drop your file here")).not.toBeInTheDocument();

  // Download dropdown shows Download Excel
  fireEvent.click(screen.getByRole("button", { name: "Download" }));
  expect(screen.getByRole("menuitem", { name: /Download Excel/i })).toBeVisible();

  // Switching to Import tab hides product table and shows import workflow
  fireEvent.click(screen.getByRole("tab", { name: "Import" }));
  expect(screen.getByRole("tab", { name: "Import" })).toHaveAttribute("aria-selected", "true");
  expect(screen.queryByRole("link", { name: "Flower Vase" })).not.toBeInTheDocument();
  expect(await screen.findByText("Drag and drop your file here")).toBeVisible();
});

it("supports expandable multi-variant rows, compact action menu, column visibility, and server pagination", async () => {
  const categories = [category("decor", "Home Decor")];
  const multiVariantProduct = product({
    id: "multi",
    name: "Multi Bangle Set",
    sku: "SLC-99",
    category_id: "decor",
    status: "draft",
  });
  multiVariantProduct.variants = [
    {
      ...timestamps,
      id: "v1",
      product_id: "multi",
      sku: "SLC-99-S",
      name: "Small",
      attributes: {},
      selling_price: 120,
      import_image_filename: null,
      purchase_cost: 60,
      original_price: 150,
      stock_quantity: 5,
      selling_unit: "set",
      units_per_pack: 1,
      low_stock_threshold: 2,
      expiry_date: null,
      is_default: true,
      is_active: true,
    },
    {
      ...timestamps,
      id: "v2",
      product_id: "multi",
      sku: "SLC-99-L",
      name: "Large",
      attributes: {},
      selling_price: 140,
      import_image_filename: null,
      purchase_cost: 70,
      original_price: 180,
      stock_quantity: 8,
      selling_unit: "set",
      units_per_pack: 1,
      low_stock_threshold: 2,
      expiry_date: null,
      is_default: false,
      is_active: true,
    },
  ];

  const page2Product = product({
    id: "p2",
    name: "Page Two Lamp",
    sku: "SLC-100",
    category_id: "decor",
    status: "published",
  });

  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ success: true, data: { products: [page2Product], total: 30 } }),
  });
  vi.stubGlobal("fetch", fetchMock);

  render(
    <ProductList
      initialProducts={[multiVariantProduct]}
      initialTotal={30}
      serverPaginated
      categories={categories}
    />,
  );

  // Multi-variant row expands to show individual variant SKUs
  expect(screen.queryByText("SLC-99-S")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "2 variants" }));
  expect(screen.getAllByText("SLC-99-S").length).toBeGreaterThan(0);
  expect(screen.getAllByText("SLC-99-L").length).toBeGreaterThan(0);

  // Compact three-dot menu shows Publish for draft product
  fireEvent.click(screen.getByRole("button", { name: "Actions for Multi Bangle Set" }));
  expect(screen.getByRole("menuitem", { name: "Publish" })).toBeVisible();
  fireEvent.keyDown(document, { key: "Escape" });

  // Column visibility toggle hides Brand
  expect(screen.getByRole("columnheader", { name: "Brand" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Columns" }));
  const dialog = screen.getByRole("dialog", { name: "Visible columns" });
  fireEvent.click(within(dialog).getByLabelText("Brand"));
  expect(screen.queryByRole("columnheader", { name: "Brand" })).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Show all" }));
  expect(screen.getByRole("columnheader", { name: "Brand" })).toBeInTheDocument();

  // Server-side pagination fetches page 2
  expect(screen.getByText("Showing 1–25 of 30 records")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  expect(fetchMock.mock.calls[0][0]).toContain("/api/v1/admin/products?page=2&pageSize=25");
  expect(await screen.findByText("Page Two Lamp")).toBeVisible();
});
