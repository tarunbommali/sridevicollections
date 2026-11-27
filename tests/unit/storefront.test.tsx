import { fireEvent, render, screen } from "@testing-library/react";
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
import { ProductDetailView } from "@/features/storefront/components/product-detail-view";
import { ProductRecommendations } from "@/features/storefront/components/product-recommendations";
import { CategoryTiles } from "@/features/storefront/components/mobile-shopping";
import { PriceDisplay } from "@/components/shared/price-display";
import { GET as getSearchSuggestions } from "@/app/api/v1/search-suggestions/route";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/server", () => ({
  createClient: async () => ({ from }),
  createPublicClient: () => ({ from }),
}));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("next/server", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/server")>(),
  connection: vi.fn(),
}));

it("keeps a category link usable when its thumbnail fails to load", () => {
  const category = { id: "jewellery-1", slug: "jewellery", name: "Jewellery" };
  const { rerender } = render(<CategoryTiles categories={[category]} images={{ jewellery: "/first.jpg" }} />);
  const tile = screen.getByRole("link", { name: "Jewellery" });
  fireEvent.error(tile.querySelector("img")!);
  expect(tile.querySelector("img")).toBeNull();
  expect(tile.querySelector("svg")).toBeInTheDocument();
  expect(tile).toHaveAttribute("href", "/shop?category=jewellery");

  rerender(<CategoryTiles categories={[{ ...category, image_url: "/new.jpg" }]} />);
  expect(tile.querySelector("img")).toHaveProperty("src", new URL("/new.jpg", window.location.href).href);
});

it("shows the same default variant price and expiry on the catalogue and detail page", async () => {
  const product = { id: "product", slug: "test-product", name: "Test Product", sku: "SKU-1",
    brand: null, category_id: "category", type: "standard", requires_expiry: true };
  const whereIn = vi.fn();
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
      select: () => query, eq: () => query, order: () => query, overrideTypes: () => query,
      in: (column: string, ids: string[]) => { whereIn(table, column, ids); return query; },
      maybeSingle: async () => ({ data: data[0] ?? null, error: null }),
      then: (resolve: (result: { data: unknown[]; error: null }) => unknown) => Promise.resolve({ data, error: null }).then(resolve),
    };
    return query;
  });
  from.mockClear();
  const { items } = await listPublicCatalogue({ category: "gifts", search: "test product" }, Promise.resolve([
    { id: "category", name: "Gifts", slug: "gifts", description: null, image_url: null, display_order: 0 },
  ]));
  expect(from).not.toHaveBeenCalledWith("categories");
  expect(whereIn).toHaveBeenCalledWith("products", "category_id", ["category"]);
  expect(whereIn).toHaveBeenCalledWith("product_variants", "product_id", ["product"]);
  expect(whereIn).toHaveBeenCalledWith("product_images", "product_id", ["product"]);
  const detail = await getPublicProductBySlug(product.slug);
  expect(items[0].defaultVariant).toMatchObject({ id: "default", basePrice: 200, effectivePrice: 180, availableStock: 0, isExpired: true });
  expect(detail?.defaultVariant).toEqual(items[0].defaultVariant);
  expect(detail?.variants).toEqual(items[0].variants);
});

it("returns lightweight suggestions with catalogue matching and sold-out products last", async () => {
  const candidate = {
    brand: null, sku: "SKU", category_id: "gifts", type: "standard", requires_expiry: false,
    is_featured: false, product_variants: [{ id: "variant", stock_quantity: 2, expiry_date: null }],
  };
  const rows: Record<string, unknown[]> = {
    categories: [{ id: "gifts", name: "Gifts" }],
    products: [
      { ...candidate, id: "sold", slug: "a-sold", name: "A Sold", is_featured: true,
        product_variants: [{ id: "sold-variant", stock_quantity: 0, expiry_date: null }] },
      { ...candidate, id: "normal", slug: "b-normal", name: "B Normal" },
      { ...candidate, id: "featured", slug: "c-featured", name: "C Featured", is_featured: true },
      { ...candidate, id: "inactive", name: "Inactive", category_id: "inactive" },
    ],
  };
  from.mockClear();
  from.mockImplementation((table: string) => {
    const query = {
      select: () => query, eq: () => query, order: () => query, not: () => query, overrideTypes: () => query,
      then: (resolve: (result: { data: unknown[]; error: null }) => unknown) =>
        Promise.resolve({ data: rows[table] ?? [], error: null }).then(resolve),
    };
    return query;
  });
  const invalid = await getSearchSuggestions(new Request("http://localhost/api/v1/search-suggestions?search=%20x"));
  expect(invalid.status).toBe(400);
  expect(from).not.toHaveBeenCalled();
  const response = await getSearchSuggestions(new Request("http://localhost/api/v1/search-suggestions?search=SKU+gifts"));
  expect(response.status).toBe(200);
  expect((await response.json()).data.items).toEqual([
    { id: "featured", slug: "c-featured", name: "C Featured" },
    { id: "normal", slug: "b-normal", name: "B Normal" },
    { id: "sold", slug: "a-sold", name: "A Sold" },
  ]);
  expect(from.mock.calls.map(([table]) => table)).toEqual(["products", "categories"]);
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
  it("offers a focusable product row and a link to the recommended category", () => {
    const items = [
      makeCard({ id: "a", name: "Gift A" }),
      makeCard({ id: "b", name: "Gift B" }),
    ];
    render(<CartProvider><ProductRecommendations kind="similar" items={items} categorySlug="gifts" /></CartProvider>);
    const list = screen.getByRole("list", { name: "Similar products" });
    expect(list).toHaveClass("snap-x", "overflow-x-auto");
    expect(list).toHaveAttribute("tabindex", "0");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "View more" })).toHaveAttribute("href", "/shop?category=gifts");
  });

  it("puts a single variant discount and share button on the photo and only shows low-stock counts", () => {
    const card = makeCard({ name: "Flower bouquet", price: 99, stock: 10 });
    const discounted = { ...card.defaultVariant, originalPrice: 199 };
    const lowStock = { ...card.defaultVariant, id: "low", name: "Small", availableStock: 3 };
    const soldOut = { ...lowStock, id: "sold", name: "Large", availableStock: 0, isAvailable: false };
    render(<CartProvider><ProductDetailView product={{
      ...card, defaultVariant: discounted, variants: [discounted, lowStock, soldOut],
      description: "Display indoors.", requiresExpiry: false, comparisons: [],
      images: [{ id: "front", secureUrl: "/front.png", altText: "Flower bouquet", isPrimary: true }],
    }} /></CartProvider>);

    const badge = screen.getByText("50% off");
    const gallery = badge.parentElement;
    expect(gallery).toContainElement(screen.getByRole("img", { name: "Flower bouquet" }));
    expect(gallery).toContainElement(screen.getByRole("button", { name: "Share product" }));
    expect(screen.getAllByText("50% off")).toHaveLength(1);
    expect(screen.getByText("₹199").tagName).toBe("S");
    expect(screen.queryByText(/in stock|only \d+ left/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Small" }));
    expect(screen.getByText("Only 3 left")).toBeVisible();
    expect(screen.queryByText("50% off")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Large" }));
    expect(screen.queryByText(/only \d+ left/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  });

  it("shows the gallery before product information and counts photos only in a swipeable gallery", () => {
    const card = makeCard({ name: "Flower bouquet" });
    const product = { ...card, description: "Display indoors.\nKeep dry.", requiresExpiry: false, comparisons: [],
      images: [{ id: "front", secureUrl: "/front.png", altText: "Front view", isPrimary: true }],
    };
    const { rerender } = render(<CartProvider><ProductDetailView product={product} /></CartProvider>);
    const single = screen.getByRole("img", { name: "Front view" });
    expect(single).toHaveClass("object-contain");
    expect(screen.queryByRole("region", { name: "Product images" })).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText("Display indoors. Keep dry.").textContent).toBe(product.description);

    rerender(<CartProvider><ProductDetailView product={{
      ...product, description: "  ", images: [...product.images,
        { id: "side", secureUrl: "/side.png", altText: "Side view", isPrimary: false }],
    }} /></CartProvider>);
    const gallery = screen.getByRole("region", { name: "Product images" });
    expect(gallery).toHaveClass("max-lg:snap-x", "max-lg:overflow-x-auto", "lg:space-y-2");
    expect(gallery).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("status")).toHaveTextContent("Photo 1 of 2");
    Object.defineProperty(gallery, "clientWidth", { value: 288 });
    gallery.scrollLeft = 288;
    fireEvent.scroll(gallery);
    expect(screen.getByRole("status")).toHaveTextContent("Photo 2 of 2");
    const pickup = screen.getByText("Pickup & WhatsApp Ordering");
    expect(pickup.closest("details")).not.toHaveAttribute("open");
    expect(gallery.compareDocumentPosition(screen.getByRole("heading", { name: card.name })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText("Product Details", { exact: true })).not.toBeInTheDocument();
  });

  it("loads a resized card thumbnail and waits for a mouse before requesting the alternate", () => {
    const image = "https://res.cloudinary.com/demo/image/upload/v123/product.jpg";
    const product = makeCard({ primaryImageUrl: image, secondaryImageUrl: image.replace("product", "alternate") });
    const { container } = render(<CartProvider><ProductCard product={product} /></CartProvider>);
    const thumbnail = screen.getByRole("img", { name: product.name });
    expect(thumbnail).toHaveAttribute("loading", "lazy");
    expect(thumbnail.getAttribute("srcset")).toContain("/c_scale,w_240/f_auto/q_auto/v123/product.jpg 240w");
    fireEvent.error(thumbnail);
    expect(thumbnail).toHaveAttribute("src", image);
    expect(thumbnail).not.toHaveAttribute("srcset");
    const link = screen.getByRole("link", { name: new RegExp(product.name) });
    const alternate = () => container.querySelector('img[src$="/alternate.jpg"]');
    fireEvent.pointerEnter(link, { pointerType: "touch" });
    expect(alternate()).toBeNull();
    fireEvent.pointerEnter(link, { pointerType: "mouse" });
    expect(alternate()).toBeInTheDocument();
  });
  it("shows the MRP and percent off against the price the customer pays", () => {
    const { rerender } = render(<PriceDisplay effectivePrice={90} basePrice={100} originalPrice={150} savingsLabel="Save {amount}" />);
    expect(screen.getByText("₹90")).toBeVisible();
    expect(screen.getByText("₹150").tagName).toBe("S");
    expect(screen.getByText("40% off")).toBeVisible();
    expect(screen.getByText("Save ₹60")).toHaveClass("hidden", "lg:inline");

    rerender(<PriceDisplay effectivePrice={100} basePrice={100} savingsLabel="Save {amount}" />);
    expect(screen.getByText("₹100")).toBeVisible();
    expect(screen.queryByText(/% off/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Save/)).not.toBeInTheDocument();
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

  it("uses a two-line title and a labelled cart button and only shows low stock when low", () => {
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

    expect(screen.getByText("Velvet Hair Clip")).toHaveClass("line-clamp-2");
    expect(screen.getByText("₹80")).toBeInTheDocument();
    expect(screen.getByText("Only 2 left")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Velvet Hair Clip to cart" })).toBeInTheDocument();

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
    expect(screen.queryByText(/Only \d+ left/)).not.toBeInTheDocument();
  });

  it("shows a single discount on the square image and updates pricing when the variant changes", () => {
    const product = makeCard({ primaryImageUrl: "/flowers.png", name: "Artificial Flower Bouquet" });
    const discounted = { ...product.defaultVariant, effectivePrice: 99, originalPrice: 199, discountName: "Store sale" };
    const standard = { ...product.defaultVariant, id: "v2", name: "Large", isDefault: false };
    const unavailable = { ...standard, id: "v3", name: "Sold-out size", isAvailable: false };
    render(<CartProvider><ProductCard product={{
      ...product, defaultVariant: discounted, variants: [discounted, standard, unavailable],
    }} /></CartProvider>);

    const image = screen.getByRole("img", { name: product.name });
    expect(image).toHaveClass("object-contain");
    expect(image.parentElement).toHaveClass("aspect-square");
    expect(screen.getByText("50% off").parentElement).toBe(image.parentElement);
    expect(screen.getByText("₹99")).toBeVisible();
    expect(screen.getByText("₹199").tagName).toBe("S");
    expect(screen.queryByText(/MRP|Store sale/)).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: unavailable.name })).toBeDisabled();

    fireEvent.change(screen.getByRole("combobox", { name: "Variant for Artificial Flower Bouquet" }), {
      target: { value: standard.id },
    });
    expect(screen.getByText("₹100")).toBeVisible();
    expect(screen.queryByText(/% off|₹199/)).not.toBeInTheDocument();
  });

  it("shows a fallback image area and disables the cart action when a product is sold out", () => {
    render(<CartProvider><ProductCard product={makeCard({ stock: 0 })} /></CartProvider>);
    expect(screen.getByText("No image").parentElement).toHaveClass("aspect-square");
    expect(screen.getByText("Sold out")).toBeVisible();
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  });
});
