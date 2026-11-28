import { expect, it } from "vitest";
import { applyShopFilters, countShopFilters, readShopFilters, readShopQuery, selectedShopFilterGroups, shopPriceRanges } from "@/features/storefront/shop-filters";

it("ignores invalid parameters independently and preserves search and collection context when clearing", () => {
  const params = new URLSearchParams("search=gift&view=categories&sort=invalid&category=Jewellery&minPrice=500&maxPrice=99&inStock=true&page=3");
  expect(readShopQuery(params)).toMatchObject({ search: "gift", sort: "featured", inStock: true, page: 3 });
  const filters = readShopFilters(params);
  expect(filters).toMatchObject({ category: "jewellery", inStock: "true" });
  expect(filters.minPrice).toBeUndefined();
  expect(countShopFilters(filters)).toBe(2);
  expect(applyShopFilters(params.toString(), {})).toBe("/shop?search=gift&view=categories");
});

it("counts filter groups and keeps the whole-rupee price ranges disjoint", () => {
  expect(countShopFilters({ sort: "discount", featured: "true", minPrice: "100", maxPrice: "249", onSale: "true", bestDeal: "true" })).toBe(3);
  expect(selectedShopFilterGroups({ sort: "featured", category: "gifts", maxPrice: "99", bestDeal: "true" })).toEqual({
    sort: false, category: true, price: true, availability: false, discount: true,
  });
  for (const price of [0, 99, 100, 249, 250, 499, 500, 10000]) {
    expect(shopPriceRanges.filter((range) => range.id !== "any" &&
      price >= Number(range.minPrice ?? 0) && price <= Number(range.maxPrice ?? Infinity))).toHaveLength(1);
  }
});
