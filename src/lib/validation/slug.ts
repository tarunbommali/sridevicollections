/**
 * Converts a display name into a URL-safe lowercase slug.
 */
export function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "item";
}

/**
 * Generates an uppercase SKU with an optional prefix.
 */
export function generateSku(prefix = "SLC"): string {
  const cleanPrefix =
    prefix
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6) || "SLC";
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return `${cleanPrefix}-${suffix}`;
}
