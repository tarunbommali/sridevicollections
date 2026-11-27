import { listPublicCatalogue, type PublicProductCardItem } from "./service";

const RECOMMENDATION_LIMIT = 6;
const CANDIDATE_LIMIT = 24;

export type RecommendationKind = "similar" | "featured" | "discover";

function shuffleProducts(products: PublicProductCardItem[]) {
  const shuffled = [...products];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export async function listProductRecommendations(
  product: Pick<PublicProductCardItem, "id" | "categorySlug">,
): Promise<{ kind: RecommendationKind; items: PublicProductCardItem[] }> {
  const category = await listPublicCatalogue({ category: product.categorySlug, limit: CANDIDATE_LIMIT });
  const similar = category.items.filter((item) => item.id !== product.id);
  if (similar.length > 0) {
    return {
      kind: "similar",
      items: [
        ...shuffleProducts(similar.filter((item) => item.hasStock)),
        ...shuffleProducts(similar.filter((item) => !item.hasStock)),
      ].slice(0, RECOMMENDATION_LIMIT),
    };
  }

  const catalogue = await listPublicCatalogue({ inStock: true, limit: CANDIDATE_LIMIT });
  const others = catalogue.items.filter((item) => item.id !== product.id);
  const featured = others.filter((item) => item.isFeatured);
  return {
    kind: featured.length > 0 ? "featured" : "discover",
    items: shuffleProducts(featured.length > 0 ? featured : others).slice(0, RECOMMENDATION_LIMIT),
  };
}
