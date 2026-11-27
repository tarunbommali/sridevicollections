import { beforeEach, expect, it, vi } from "vitest";
import { listProductRecommendations } from "@/features/storefront/recommendations";
import { listPublicCatalogue, type PublicProductCardItem } from "@/features/storefront/service";

vi.mock("@/features/storefront/service", () => ({ listPublicCatalogue: vi.fn() }));

const catalogue = vi.mocked(listPublicCatalogue);
const current = { id: "current", categorySlug: "gifts" };

function item(id: string, hasStock = true, isFeatured = false) {
  return { id, hasStock, isFeatured } as PublicProductCardItem;
}

function results(items: PublicProductCardItem[]) {
  return { items, total: items.length, page: 1, limit: 24, totalPages: 1 };
}

beforeEach(() => { catalogue.mockReset(); });

it("selects same-category items, excludes the current product, and keeps sold-out items last", async () => {
  catalogue.mockResolvedValueOnce(results([
    item(current.id), item("gift-a"), item("sold-out", false), item("gift-b"),
  ]));
  const recommendation = await listProductRecommendations(current);
  expect(catalogue).toHaveBeenCalledExactlyOnceWith({ category: "gifts", limit: 24 });
  expect(recommendation.kind).toBe("similar");
  expect(recommendation.items.slice(0, 2).map(({ id }) => id).sort()).toEqual(["gift-a", "gift-b"]);
  expect(recommendation.items.at(-1)?.id).toBe("sold-out");
});

it("falls back to in-stock featured items when there are no other same-category products", async () => {
  catalogue.mockResolvedValueOnce(results([item(current.id)]))
    .mockResolvedValueOnce(results([item(current.id, true, true), item("featured", true, true), item("other")]));
  const recommendation = await listProductRecommendations(current);
  expect(catalogue).toHaveBeenLastCalledWith({ inStock: true, limit: 24 });
  expect(recommendation).toEqual({ kind: "featured", items: [item("featured", true, true)] });
});

it("shows at most six other products when there are no featured matches", async () => {
  const others = Array.from({ length: 8 }, (_, index) => item(`item-${index}`));
  catalogue.mockResolvedValueOnce(results([])).mockResolvedValueOnce(results(others));
  const recommendation = await listProductRecommendations(current);
  expect(recommendation.kind).toBe("discover");
  expect(recommendation.items).toHaveLength(6);
  expect(new Set(recommendation.items.map(({ id }) => id)).size).toBe(6);
  expect(others).toEqual(expect.arrayContaining(recommendation.items));
});
