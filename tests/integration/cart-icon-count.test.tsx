import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import StorefrontLayout from "@/app/(storefront)/layout";
import { CART_STORAGE_KEY, useCart } from "@/features/cart/cart-context";
import { CartIconCount } from "@/features/cart/components/cart-icon-count";
import { ProductCard } from "@/features/storefront/components/product-card";
import type { PublicProductCardItem, PublicVariantProjection } from "@/features/storefront/service";

const small: PublicVariantProjection = {
  id: "a", sku: "VAR-A", name: "Small", attributes: {}, basePrice: 100, effectivePrice: 100,
  discountName: null, originalPrice: null, availableStock: 5, isAvailable: true, isExpired: false,
  sellingUnit: "set", unitsPerPack: 1, lowStockThreshold: 3, expiryDate: null, isDefault: true,
};
const large = { ...small, id: "b", sku: "VAR-B", name: "Large", availableStock: 2, isDefault: false };
const product: PublicProductCardItem = {
  id: "bangles", sku: "SLC-001", name: "Bangles", slug: "bangles", categoryId: "jewellery",
  categoryName: "Jewellery", categorySlug: "jewellery", brand: null, type: "standard",
  isFeatured: false, isBestDeal: false, isClearance: false, primaryImageUrl: null,
  defaultVariant: small, variants: [small, large], hasStock: true, publishedAt: null,
};

function CartActions() {
  const { dispatch } = useCart();
  return (
    <>
      <button onClick={() => dispatch({ type: "SET_QUANTITY", variantId: "a", quantity: 1 })}>Change quantity</button>
      <button onClick={() => dispatch({ type: "CLEAR" })}>Clear cart</button>
    </>
  );
}

afterEach(() => localStorage.removeItem(CART_STORAGE_KEY));

it("adds one selected variant per tap and counts distinct products in the badge", () => {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({
    items: [{ variantId: "a", productId: product.id, quantity: 3 }],
    couponCode: null,
  }));
  const clip = { ...small, id: "clip", name: "Standard" };
  render(
    <StorefrontLayout>
      <a href="/cart">Cart<CartIconCount /></a>
      <ProductCard product={product} />
      <ProductCard product={{ ...product, id: "clip", name: "Hair Clip", slug: "hair-clip", defaultVariant: clip, variants: [clip] }} />
      <CartActions />
    </StorefrontLayout>,
  );

  expect(screen.getByRole("link", { name: /Cart\s*\(1 item\)/ })).toBeVisible();
  const [bangles, hairClip] = screen.getAllByRole("article");
  fireEvent.change(within(bangles).getByLabelText("Variant for Bangles"), { target: { value: "b" } });
  expect(within(bangles).queryByRole("group", { name: "Quantity for Bangles" })).toBeNull();
  fireEvent.click(within(bangles).getByRole("button", { name: "Add Bangles to cart" }));
  const checked = within(bangles).getByRole("button", { name: "In cart. Add one more of Bangles" });
  expect(checked.querySelector(".lucide-shopping-cart")).toBeInTheDocument();
  expect(checked.querySelector(".lucide-check")).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!)).toMatchObject({
    items: [{ variantId: "a", quantity: 3 }, { variantId: "b", quantity: 1 }],
  });
  fireEvent.click(checked);
  expect(within(bangles).getByRole("status")).toHaveTextContent("Added to cart.");
  const atStockLimit = within(bangles).getByRole("button", { name: "In cart" });
  expect(atStockLimit).toBeDisabled();
  expect(atStockLimit.querySelector("svg")).toHaveClass("lucide-shopping-cart");
  expect(screen.getByRole("link", { name: /Cart\s*\(1 item\)/ })).toBeVisible();
  expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!)).toMatchObject({
    items: [{ variantId: "a", quantity: 3 }, { variantId: "b", quantity: 2 }],
  });
  fireEvent.click(within(hairClip).getByRole("button", { name: "Add Hair Clip to cart" }));
  expect(screen.getByRole("link", { name: /Cart\s*\(2 items\)/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Change quantity" }));
  expect(screen.getByRole("link", { name: /Cart\s*\(2 items\)/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Clear cart" }));
  expect(screen.getByRole("link", { name: "Cart" })).toBeVisible();
});
