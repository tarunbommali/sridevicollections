import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { catalogueQuerySchema } from "@/features/storefront/schemas";
import {
  filterAndSortCatalogueItems,
  getPublicProductBySlug,
  listPublicCatalogue,
  type PublicProductCardItem,
} from "@/features/storefront/service";
import { CART_STORAGE_KEY, CartProvider, useCart } from "@/features/cart/cart-context";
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

function RemoveCartVariant({ variantId }: { variantId: string }) {
  const { dispatch } = useCart();
  return <button type="button" onClick={() => dispatch({ type: "REMOVE_ITEM", variantId })}>Remove test variant</button>;
}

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

it("requests a responsive category photo and retries the original if resizing fails", () => {
  const original = "https://res.cloudinary.com/shop/image/upload/v1/category.jpg";
  render(<CategoryTiles categories={[{ id: "1", name: "Gifts", slug: "gifts", image_url: original }]} />);
  const tile = screen.getByRole("link", { name: "Gifts" });
  const image = within(tile).getByRole("presentation");
  expect(image.getAttribute("srcset")).toContain("w_240/f_auto/q_auto/v1/category.jpg 240w");
  fireEvent.error(image);
  expect(image).not.toHaveAttribute("srcset");
  expect(image).toHaveAttribute("src", original);
  fireEvent.error(image);
  expect(tile.querySelector("img")).toBeNull();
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
    products: [{ ...product, product_variants: variants }],
    categories: [{ id: "category", name: "Gifts", slug: "gifts" }],
    product_variants: variants,
    discount_campaigns: [{ id: "discount", name: "Store offer", scope: "store", type: "percentage", value: 10,
      starts_at: "2000-01-01T00:00:00Z", ends_at: "2100-01-01T00:00:00Z", is_active: true }],
  };
  from.mockImplementation((table: string) => {
    const data = rows[table] ?? [];
    const query = {
      select: () => query, eq: (column: string, value: string) => { whereIn(table, column, [value]); return query; },
      order: () => query, not: () => query, overrideTypes: () => query, range: () => query,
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
  expect(from).not.toHaveBeenCalledWith("product_variants");
  expect(whereIn).toHaveBeenCalledWith("product_images", "product_id", ["product"]);
  const detail = await getPublicProductBySlug(product.slug);
  expect(items[0].defaultVariant).toMatchObject({ id: "default", basePrice: 200, effectivePrice: 180, availableStock: 0, isExpired: true });
  expect(detail?.defaultVariant).toEqual(items[0].defaultVariant);
  expect(detail?.variants).toEqual(items[0].variants);
});

it("returns products and collections with thumbnails and keeps sold-out products last", async () => {
  const candidate = {
    brand: null, sku: "SKU", category_id: "gifts", type: "standard", requires_expiry: false,
    is_featured: false, product_variants: [{ id: "variant", stock_quantity: 2, expiry_date: null }],
  };
  const rows: Record<string, unknown[]> = {
    categories: [{ id: "gifts", name: "Gift Items", slug: "gift-items", image_url: null }],
    product_images: [
      { product_id: "featured", secure_url: "/featured.webp" },
      { product_id: "featured", secure_url: "/alternate.webp" },
    ],
    products: [
      { ...candidate, id: "sold", slug: "a-sold", name: "A Sold", is_featured: true,
        product_variants: [{ id: "sold-variant", stock_quantity: 0, expiry_date: null }] },
      { ...candidate, id: "normal", slug: "b-normal", name: "B Normal" },
      { ...candidate, id: "featured", slug: "c-featured", name: "C Featured", is_featured: true },
      { ...candidate, id: "inactive", name: "Inactive", category_id: "inactive" },
    ],
  };
  const whereIn = vi.fn();
  from.mockClear();
  from.mockImplementation((table: string) => {
    const query = {
      select: () => query, eq: () => query, order: () => query, not: () => query, overrideTypes: () => query, range: () => query,
      in: (column: string, ids: string[]) => { whereIn(column, ids); return query; },
      then: (resolve: (result: { data: unknown[]; error: null }) => unknown) =>
        Promise.resolve({ data: rows[table] ?? [], error: null }).then(resolve),
    };
    return query;
  });
  const invalid = await getSearchSuggestions(new Request("http://localhost/api/v1/search-suggestions?search=%20"));
  expect(invalid.status).toBe(400);
  expect(from).not.toHaveBeenCalled();
  const response = await getSearchSuggestions(new Request("http://localhost/api/v1/search-suggestions?search=g"));
  expect(response.status).toBe(200);
  const category = { name: "Gift Items", slug: "gift-items" };
  expect((await response.json()).data).toEqual({
    items: [
      { id: "featured", slug: "c-featured", name: "C Featured", category, thumbnailUrl: "/featured.webp" },
      { id: "normal", slug: "b-normal", name: "B Normal", category, thumbnailUrl: null },
      { id: "sold", slug: "a-sold", name: "A Sold", category, thumbnailUrl: null },
    ],
    collections: [{ id: "gifts", ...category, thumbnailUrl: "/featured.webp" }],
  });
  expect(whereIn).toHaveBeenCalledWith("product_id", ["featured", "normal", "sold"]);
  expect(from.mock.calls.map(([table]) => table)).toEqual(["products", "categories", "product_images"]);
});

it("uses the full catalogue before sorting and only reads images for the requested page", async () => {
  const products = Array.from({ length: 1_201 }, (_, index) => ({
    id: String(index), sku: String(index), name: `Gift ${index}`, slug: `gift-${index}`,
    category_id: "gifts", type: "standard",
    product_variants: [{
      id: `v-${index}`, is_default: true, selling_price: 1_201 - index,
      stock_quantity: index === 1_200 ? 0 : 3,
    }],
  }));
  const ranges = vi.fn();
  const imageIds = vi.fn();
  from.mockImplementation(() => {
    let data: unknown[] = [];
    const query = {
      select: () => query, eq: () => query, not: () => query, order: () => query, overrideTypes: () => query,
      range: (first: number, last: number) => {
        ranges(first, last);
        data = products.slice(first, last + 1);
        return query;
      },
      in: (_column: string, ids: string[]) => { imageIds(ids); return query; },
      then: (resolve: (result: { data: unknown[]; error: null }) => unknown) =>
        Promise.resolve({ data, error: null }).then(resolve),
    };
    return query;
  });

  const result = await listPublicCatalogue({ search: "gift", sort: "price_asc", page: 2, limit: 2 }, Promise.resolve([
    { id: "gifts", name: "Gift Items", slug: "gift-items", description: null, image_url: null, display_order: 0 },
  ]));
  expect(result.total).toBe(1_201);
  expect(result.items.map(({ id }) => id)).toEqual(["1197", "1196"]);
  expect(ranges.mock.calls).toEqual([[0, 499], [500, 999], [1000, 1499]]);
  expect(imageIds.mock.calls).toEqual([[["1196", "1197"]]]);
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

  it("places the share button by the title and the selected variant’s discount in the price row", () => {
    const card = makeCard({ name: "Flower bouquet", price: 99, stock: 10 });
    const discounted = { ...card.defaultVariant, originalPrice: 199 };
    const lowStock = { ...card.defaultVariant, id: "low", name: "Small", availableStock: 3 };
    const soldOut = { ...lowStock, id: "sold", name: "Large", availableStock: 0, isAvailable: false };
    render(<CartProvider><ProductDetailView product={{
      ...card, defaultVariant: discounted, variants: [discounted, lowStock, soldOut],
      description: "Display indoors.", requiresExpiry: false, comparisons: [],
      images: [
        { id: "front", secureUrl: "/front.png", altText: "Front view", isPrimary: true },
        { id: "side", secureUrl: "/side.png", altText: "Side view", isPrimary: false },
      ],
    }} /></CartProvider>);

    const discount = screen.getByText("50% off");
    const gallery = screen.getByRole("region", { name: "Product images" });
    const share = screen.getByRole("button", { name: "Share product" });
    expect(gallery).toContainElement(screen.getByRole("img", { name: "Front view" }));
    expect(gallery).not.toContainElement(share);
    expect(gallery).not.toContainElement(discount);
    expect(share.closest("header")).toContainElement(screen.getByRole("heading", { name: card.name, level: 1 }));
    expect(discount.parentElement).toContainElement(screen.getByText("₹99"));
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

  it("edits the selected variant in the cart, caps rapid increases, and restores Add to Cart at zero", () => {
    const card = makeCard({ name: "Flower bouquet", stock: 5 });
    const other = { ...card.defaultVariant, id: "another-size", name: "Large", isDefault: false };
    const product = { ...card, variants: [card.defaultVariant, other], description: null, requiresExpiry: false, comparisons: [], images: [] };
    render(<CartProvider><ProductDetailView product={product} /></CartProvider>);

    const increase = screen.getByRole("button", { name: "Increase quantity" });
    const decrease = screen.getByRole("button", { name: "Decrease quantity" });
    const quantity = screen.getByRole("spinbutton", { name: "Quantity" });
    expect(decrease).toBeDisabled();
    fireEvent.click(increase);
    expect(quantity).toHaveValue(2);
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).items).toEqual([]);
    const add = screen.getByRole("button", { name: "Add to Cart" });
    add.focus();
    fireEvent.click(add);
    const goToCart = screen.getByRole("link", { name: "Go to Cart" });
    expect(goToCart).toHaveAttribute("href", "/cart");
    expect(goToCart).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Add to Cart" })).not.toBeInTheDocument();
    expect(quantity).toHaveValue(2);
    expect(quantity).not.toHaveAttribute("readonly");
    expect(decrease).toBeEnabled();
    act(() => { for (let click = 0; click < 4; click++) increase.click(); });
    expect(quantity).toHaveValue(5);
    expect(increase).toBeDisabled();
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).items).toMatchObject([{ variantId: card.defaultVariant.id, quantity: 5 }]);
    fireEvent.click(decrease);
    expect(quantity).toHaveValue(4);
    expect(increase).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: other.name }));
    expect(quantity).toHaveValue(1);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeEnabled();
    expect(screen.queryByRole("link", { name: "Go to Cart" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: card.defaultVariant.name }));
    expect(screen.getByRole("link", { name: "Go to Cart" })).toBeInTheDocument();
    expect(quantity).toHaveValue(4);
    fireEvent.change(quantity, { target: { value: "1" } });
    expect(decrease).toBeEnabled();
    fireEvent.click(decrease);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeEnabled();
    expect(quantity).toHaveValue(1);
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).items).toEqual([]);
  });

  it("allows reducing a saved quantity when the variant has become unavailable", () => {
    const card = makeCard({ id: "unavailable-in-cart", stock: 0 });
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items: [{ variantId: card.defaultVariant.id, quantity: 2 }], couponCode: null }));
    render(<CartProvider><ProductDetailView product={{
      ...card, description: null, requiresExpiry: false, comparisons: [], images: [],
    }} /></CartProvider>);
    const quantity = screen.getByRole("spinbutton", { name: "Quantity" });
    const decrease = screen.getByRole("button", { name: "Decrease quantity" });
    expect(quantity).toHaveValue(2);
    expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
    expect(decrease).toBeEnabled();
    fireEvent.click(decrease);
    expect(quantity).toHaveValue(1);
    fireEvent.click(decrease);
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: "Go to Cart" })).not.toBeInTheDocument();
  });

  it("shows the gallery first and tracks the active photo in a swipeable gallery", () => {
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
    expect(gallery).toHaveClass("max-lg:snap-x", "max-lg:overflow-x-auto", "lg:divide-y");
    expect(gallery).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("status")).toHaveTextContent("Photo 1 of 2");
    const dots = screen.getByRole("status").parentElement!.querySelectorAll("[data-current]");
    expect(dots[0]).toHaveAttribute("data-current", "true");
    Object.defineProperty(gallery, "clientWidth", { value: 288 });
    gallery.scrollLeft = 288;
    fireEvent.scroll(gallery);
    expect(screen.getByRole("status")).toHaveTextContent("Photo 2 of 2");
    expect(dots[1]).toHaveAttribute("data-current", "true");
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

  it("filters and ranks the displayed discounts while keeping sold-out deals last", () => {
    const priced = (id: string, effectivePrice: number, stock: number) => {
      const item = makeCard({ id, price: 200, stock });
      return { ...item, defaultVariant: { ...item.defaultVariant, effectivePrice } };
    };
    const items = [priced("regular", 200, 3), priced("less", 180, 3), priced("more", 140, 3), priced("sold", 90, 0)];
    const query = catalogueQuerySchema.parse({ sort: "discount", onSale: "true", maxPrice: "180" });
    expect(filterAndSortCatalogueItems(items, query).items.map(({ id }) => id)).toEqual(["more", "less", "sold"]);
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

  it("checks the card cart icon for the selected variant and still adds one unit up to the stock limit", () => {
    const product = makeCard({ name: "Velvet Hair Clip", stock: 2 });
    const other = { ...product.defaultVariant, id: "other-color", name: "Black", isDefault: false };
    render(<CartProvider>
      <ProductCard product={{ ...product, variants: [product.defaultVariant, other] }} />
      <RemoveCartVariant variantId={product.defaultVariant.id} />
    </CartProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Add Velvet Hair Clip to cart" }));
    const checked = screen.getByRole("button", { name: "In cart. Add one more of Velvet Hair Clip" });
    expect(checked.querySelector(".lucide-check")).toBeInTheDocument();
    expect(checked).toHaveClass("bg-success/10");
    fireEvent.click(checked);
    expect(screen.getByRole("button", { name: "In cart" })).toBeDisabled();
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).items).toMatchObject([{ variantId: product.defaultVariant.id, quantity: 2 }]);

    const picker = screen.getByRole("combobox", { name: "Variant for Velvet Hair Clip" });
    fireEvent.change(picker, { target: { value: other.id } });
    expect(screen.getByRole("button", { name: "Add Velvet Hair Clip to cart" }).querySelector(".lucide-check")).toBeNull();
    fireEvent.change(picker, { target: { value: product.defaultVariant.id } });
    expect(screen.getByRole("button", { name: "In cart" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Remove test variant" }));
    expect(screen.getByRole("button", { name: "Add Velvet Hair Clip to cart" })).toBeEnabled();
  });
});
