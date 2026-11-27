export function categoryHref(slug: string) {
  return `/shop?category=${encodeURIComponent(slug)}`;
}
