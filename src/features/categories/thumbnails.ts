const defaultThumbnailSlugs = [
  "jewellery",
  "hair-accessories",
  "bags-purses",
  "gift-items",
  "home-decor",
  "household-items",
  "toys-games",
  "stationery",
  "cosmetics",
  "party-supplies",
  "baby-care",
  "personal-care",
];

export function defaultCategoryThumbnail(slug: string): string | undefined {
  const index = defaultThumbnailSlugs.indexOf(slug);
  return index === -1 ? undefined : `/collection${index + 1}_thumbnail.png`;
}
