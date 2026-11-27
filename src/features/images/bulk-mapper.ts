export interface BulkImagePreviewItem {
  filename: string;
  parsedSku: string | null;
  imageOrder: number | null;
  productId: string | null;
  status: "matched" | "unknown_sku" | "duplicate" | "limit_exceeded" | "invalid_name";
  message: string;
}

const BULK_FILENAME_REGEX = /^([A-Za-z0-9-]+?)(?:_(\d{1,2}))?\.(jpe?g|png|webp)$/i;

/**
 * Maps bulk filenames like `SLC-001_01.jpg` to product SKUs and validates
 * duplicates, unknown SKUs, and the 4-image per product limit.
 */
export function previewBulkImageMappings(
  filenames: string[],
  existingProductsBySku: Map<string, { id: string; existingImageCount: number }>,
): BulkImagePreviewItem[] {
  const seenKeys = new Set<string>();
  const pendingCountByProduct = new Map<string, number>();

  return filenames.map((filename) => {
    const match = BULK_FILENAME_REGEX.exec(filename.trim());
    if (!match) {
      return {
        filename,
        parsedSku: null,
        imageOrder: null,
        productId: null,
        status: "invalid_name",
        message: "Expected format SKU_01.jpg (JPEG, PNG, or WebP).",
      };
    }

    const parsedSku = match[1].toUpperCase();
    const imageOrder = match[2] ? Number(match[2]) : 1;
    const product = existingProductsBySku.get(parsedSku);

    if (!product) {
      return {
        filename,
        parsedSku,
        imageOrder,
        productId: null,
        status: "unknown_sku",
        message: `Unknown SKU "${parsedSku}".`,
      };
    }

    const dedupeKey = `${parsedSku}#${imageOrder}`;
    if (seenKeys.has(dedupeKey)) {
      return {
        filename,
        parsedSku,
        imageOrder,
        productId: product.id,
        status: "duplicate",
        message: `Duplicate image slot ${imageOrder} for ${parsedSku}.`,
      };
    }
    seenKeys.add(dedupeKey);

    const pending = pendingCountByProduct.get(product.id) ?? 0;
    if (product.existingImageCount + pending >= 4) {
      return {
        filename,
        parsedSku,
        imageOrder,
        productId: product.id,
        status: "limit_exceeded",
        message: `Product ${parsedSku} already reached the 4-image limit.`,
      };
    }
    pendingCountByProduct.set(product.id, pending + 1);

    return {
      filename,
      parsedSku,
      imageOrder,
      productId: product.id,
      status: "matched",
      message: `Ready to attach as image #${imageOrder} for ${parsedSku}.`,
    };
  });
}
