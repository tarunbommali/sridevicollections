import { act, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import StorefrontHomePage from "@/app/(storefront)/(home)/page";
import { listPublicCatalogue, listPublicCategories } from "@/features/storefront/service";

vi.mock("@/components/layouts/storefront-shell", () => ({
  StorefrontShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/features/storefront/service", () => ({
  listPublicCategories: vi.fn(),
  getPublicStoreInfo: vi.fn(),
  listPublicCatalogue: vi.fn(),
}));

it("uses configured and product images and shows a placeholder for a category without either", async () => {
  const configuredImage = "https://res.cloudinary.com/shop/image/upload/category.webp";
  const productImage = "https://res.cloudinary.com/shop/image/upload/product.webp";
  const category = { description: null, display_order: 0 };
  vi.mocked(listPublicCategories).mockResolvedValue([
    { ...category, id: "1", name: "Custom category", slug: "custom", image_url: configuredImage },
    { ...category, id: "2", name: "Gift Items", slug: "gift-items", image_url: null },
    { ...category, id: "3", name: "Home Decor", slug: "home-decor", image_url: null },
  ]);
  vi.mocked(listPublicCatalogue).mockResolvedValue({
    items: [{ categorySlug: "gift-items", primaryImageUrl: productImage } as Awaited<ReturnType<typeof listPublicCatalogue>>["items"][number]],
    total: 1, page: 1, limit: 50, totalPages: 1,
  });

  const page = await StorefrontHomePage();
  await act(async () => { render(page); });

  const tile = (name: string) => within(screen.getByRole("link", { name }));
  expect(tile("Custom category").getByRole("presentation")).toHaveAttribute("src", configuredImage);
  expect(tile("Gift Items").getByRole("presentation")).toHaveAttribute("src", productImage);
  expect(tile("Home Decor").queryByRole("presentation")).toBeNull();
});

it("keeps categories visible when the optional product photo lookup fails", async () => {
  vi.mocked(listPublicCategories).mockResolvedValue([
    { id: "1", name: "Gift Items", slug: "gift-items", description: null, image_url: null, display_order: 0 },
  ]);
  vi.mocked(listPublicCatalogue).mockRejectedValue(new Error("Catalogue unavailable"));

  const page = await StorefrontHomePage();
  await act(async () => { render(page); });

  const tile = within(screen.getByRole("link", { name: "Gift Items" }));
  expect(tile.queryByRole("presentation")).toBeNull();
});

it("lets shoppers open a category while its fallback photo is still loading", async () => {
  vi.mocked(listPublicCategories).mockResolvedValue([
    { id: "1", name: "Gift Items", slug: "gift-items", description: null, image_url: null, display_order: 0 },
  ]);
  vi.mocked(listPublicCatalogue).mockReturnValue(new Promise(() => {}));
  render(await StorefrontHomePage());
  expect(screen.getByRole("link", { name: "Gift Items" })).toHaveAttribute("href", "/shop?category=gift-items");
});
