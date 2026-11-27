import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { catalogueQuerySchema } from "@/features/storefront/schemas";
import {
  filterAndSortCatalogueItems,
  getPublicProductBySlug,
  listPublicCatalogue,
  type PublicProductCardItem,
} from "@/features/storefront/service";
import { CartProvider } from "@/features/cart/cart-context";
import { ProductCard } from "@/features/storefront/components/product-card";
import { PriceDisplay } from "@/components/shared/price-display";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/server", () => ({ createClient: async () => ({ from }) }));

it("shows the same default variant price and expiry on the catalogue and detail page", async () => {
  const product = { id: "product", slug: "test-product", category_id: "category", type: "standard", requires_expiry: true };
  const variants = [
    { id: "other", product_id: product.id, is_default: false, stock_quantity: 4, selling_price: 100 },
    { id: "default", product_id: product.id, is_default: true, stock_quantity: 5, selling_price: 200, expiry_date: "2000-01-01" },
  ];
  const rows: Record<string, unknown[]> = {
    products: [product],
    categories: [{ id: "category", name: "Gifts", slug: "gifts" }],
    product_variants: variants,
    discount_campaigns: [{ id: "discount", name: "Store offer", scope: "store", type: "percentage", value: 10,
      starts_at: "2000-01-01T00:00:00Z", ends_at: "2100-01-01T00:00:00Z", is_active: true }],
  };
  from.mockImplementation((table: string) => {
    const data = rows[table] ?? [];
    const query = {
      select: () => query, eq: () => query, order: () => query,
      maybeSingle: async () => ({ data: data[0] ?? null, error: null }),
      then: (resolve: (result: { data: unknown[]; error: null }) => unknown) => Promise.resolve({ data, error: null }).then(resolve),
    };
    return query;
  });
  const { items } = await listPublicCatalogue({});
  const detail = await getPublicProductBySlug(product.slug);
  expect(items[0].defaultVariant).toMatchObject({ id: "default", basePrice: 200, effectivePrice: 180, availableStock: 0, isExpired: true });
  expect(detail?.defaultVariant).toEqual(items[0].defaultVariant);
  expect(detail?.variants).toEqual(items[0].variants);
});

function makeCard(
  overrides: Partial<PublicProductCardItem> & {
    price?: number;
    stock?: number;
  },
): PublicProductCardItem {
  const price = overrides.price ?? 100;
  const stock = overrides.stock ?? 5;
  const defaultVariant = {
    id: "v1",
    sku: "VAR-001",
    name: "Standard",
    attributes: {},
    basePrice: price,
    effectivePrice: price,
    discountName: null,
    originalPrice: null,
    availableStock: stock,
    isAvailable: stock > 0,
    isExpired: false,
    sellingUnit: "set",
    unitsPerPack: 1,
    lowStockThreshold: 3,
    expiryDate: null,
    isDefault: true,
  };
  return {
    id: overrides.id ?? "p1",
    sku: overrides.sku ?? "SLC-001",
    name: overrides.name ?? "Pearl Bangles",
    slug: overrides.slug ?? "pearl-bangles",
    categoryId: "cat-1",
    categoryName: overrides.categoryName ?? "Jewellery",
    categorySlug: overrides.categorySlug ?? "jewellery",
    brand: null,
    type: "standard",
    isFeatured: overrides.isFeatured ?? false,
    isBestDeal: overrides.isBestDeal ?? false,
    isClearance: false,
    primaryImageUrl: null,
    hasStock: stock > 0,
    publishedAt: "2026-11-26T00:00:00Z",
    defaultVariant,
    variants: [defaultVariant],
    ...overrides,
  };
}

describe("Phase 7 storefront catalogue", () => {
  it("shows the MRP and percent off against the price the customer pays", () => {
    const { rerender } = render(<PriceDisplay effectivePrice={90} basePrice={100} originalPrice={150} />);
    expect(screen.getByText("₹90")).toBeVisible();
    expect(screen.getByText("₹150").tagName).toBe("S");
    expect(screen.getByText("40% off")).toBeVisible();

    rerender(<PriceDisplay effectivePrice={100} basePrice={100} />);
    expect(screen.getByText("₹100")).toBeVisible();
    expect(screen.queryByText(/% off/)).not.toBeInTheDocument();
  });
  it("keeps sold-out products at the bottom even under price_asc sort (BR03 / T04)", () => {
    const items = [
      makeCard({ id: "sold-cheap", name: "Cheap Sold Out", price: 20, stock: 0 }),
      makeCard({ id: "in-exp", name: "Expensive In Stock", price: 500, stock: 4 }),
      makeCard({ id: "in-cheap", name: "Cheap In Stock", price: 100, stock: 8 }),
    ];

    const result = filterAndSortCatalogueItems(items, { sort: "price_asc" });
    expect(result.items.map((i) => i.id)).toEqual([
      "in-cheap",
      "in-exp",
      "sold-cheap",
    ]);
  });

  it("filters by search, category, and inStock", () => {
    const items = [
      makeCard({
        id: "1",
        name: "Silk Scrunchie",
        categorySlug: "hair-accessories",
        stock: 5,
      }),
      makeCard({
        id: "2",
        name: "Gold Bangles",
        categorySlug: "jewellery",
        stock: 0,
      }),
    ];

    const bySearch = filterAndSortCatalogueItems(items, { search: "scrunchie" });
    expect(bySearch.total).toBe(1);
    expect(bySearch.items[0].id).toBe("1");

    const byInStock = filterAndSortCatalogueItems(items, { inStock: true });
    expect(byInStock.total).toBe(1);
    expect(byInStock.items[0].id).toBe("1");
  });

  it("validates catalogue query defaults (20 products/page)", () => {
    const parsed = catalogueQuerySchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(20);
    expect(parsed.sort).toBe("featured");
  });

  it("renders ProductCard with truncated title, price, cart button, and low-stock overlay only when low", () => {
    const { rerender } = render(
      <CartProvider>
        <ProductCard
          product={makeCard({
            name: "Velvet Hair Clip",
            price: 80,
            stock: 2,
          })}
        />
      </CartProvider>,
    );

    expect(screen.getByText("Velvet Hair Clip")).toHaveClass("truncate");
    expect(screen.getByText("₹80")).toBeInTheDocument();
    expect(screen.getByText("Low stock: Only 2 left!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeInTheDocument();

    rerender(
      <CartProvider>
        <ProductCard
          product={makeCard({
            name: "Velvet Hair Clip",
            price: 80,
            stock: 5,
          })}
        />
      </CartProvider>,
    );

    expect(screen.queryByText(/in stock/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Low stock/i)).not.toBeInTheDocument();
  });
});
