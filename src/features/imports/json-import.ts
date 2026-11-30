import { z } from "zod";
import type { QueryData } from "@supabase/supabase-js";
import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { MAX_IMPORT_ROWS } from "./spreadsheet";
import type {
  DuplicateMatchCandidate,
  JsonImportCommitResult,
  JsonImportPreviewItem,
  JsonImportPreviewResult,
} from "./json-constants";

export {
  EXAMPLE_JSON_PRODUCTS,
  type DuplicateMatchCandidate,
  type DuplicateResolution,
  type JsonImportCommitResult,
  type JsonImportPreviewItem,
  type JsonImportPreviewResult,
  type JsonImportStatus,
} from "./json-constants";

const ALLOWED_KEYS = new Set([
  "sku",
  "name",
  "description",
  "category",
  "original_price",
  "selling_price",
]);

const productSku = z.string().trim().toUpperCase().min(2).max(40);
type ImportClient = Awaited<ReturnType<typeof createClient>>;

function productMatchQuery(supabase: ImportClient) {
  return supabase.from("products").select(
    "id, sku, name, status, categories(name), product_variants(id, sku, name, original_price, selling_price)",
  );
}

function toProductMatch(row: QueryData<ReturnType<typeof productMatchQuery>>[number]): DuplicateMatchCandidate {
  const category = Array.isArray(row.categories) ? row.categories[0] : row.categories;
  return {
    productId: row.id,
    sku: row.sku,
    name: row.name,
    status: row.status,
    categoryName: category?.name ?? null,
    variants: (row.product_variants ?? []).map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      name: variant.name,
      originalPrice: variant.original_price,
      sellingPrice: variant.selling_price,
    })),
  };
}

async function loadProductsBySku(supabase: ImportClient, skus: string[]) {
  const unique = [...new Set(skus)];
  const products = new Map<string, DuplicateMatchCandidate>();
  for (let offset = 0; offset < unique.length; offset += 50) {
    const batch = unique.slice(offset, offset + 50);
    // Quote the operands so a SKU containing PostgREST delimiters stays a single value.
    const operands = batch.map((sku) => `"${sku.replace(/[\\"]/g, "\\$&")}"`).join(",");
    const { data, error } = await productMatchQuery(supabase)
      .filter("sku", "in", `(${operands})`)
      .eq("product_variants.is_active", true);
    if (error) throw new AppError("DB_ERROR", "Failed to look up product SKUs.", 500);
    for (const row of data ?? []) products.set(row.sku, toProductMatch(row));
  }
  return products;
}

const jsonProductItemSchema = z
  .object({
    sku: productSku.optional(),
    name: z
      .string({ error: "name must be a text string." })
      .trim()
      .min(2, "name must be at least 2 characters.")
      .max(120, "name must be 120 characters or fewer."),
    description: z
      .string({ error: "description must be a text string." })
      .trim()
      .min(1, "description is required.")
      .max(2000, "description must be 2000 characters or fewer."),
    category: z
      .string({ error: "category must be a text string." })
      .trim()
      .min(1, "category cannot be empty.")
      .max(120, "category must be 120 characters or fewer.")
      .optional(),
    original_price: z
      .number({ error: "original_price must be a number." })
      .int("original_price must be a whole number in rupees.")
      .positive("original_price must be greater than 0.")
      .max(2147483647, "original_price exceeds maximum allowed value."),
    selling_price: z
      .number({ error: "selling_price must be a number." })
      .int("selling_price must be a whole number in rupees.")
      .min(0, "selling_price cannot be negative.")
      .max(2147483647, "selling_price exceeds maximum allowed value."),
  })
  .strict()
  .refine((data) => data.selling_price <= data.original_price, {
    message: "selling_price cannot be greater than original_price.",
    path: ["selling_price"],
  });

export function normalizeProductName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function parseAndValidateJsonProducts(rawText: string): {
  parsedItems: Array<{
    index: number;
    sku?: string;
    name: string;
    description: string;
    category: string | null;
    originalPrice: number | null;
    sellingPrice: number | null;
    errors: string[];
  }>;
  fatalError?: string;
} {
  let raw: unknown;
  try {
    raw = JSON.parse(rawText);
  } catch {
    return {
      parsedItems: [],
      fatalError: "Invalid JSON syntax. Paste a valid JSON array from ChatGPT.",
    };
  }

  if (!Array.isArray(raw)) {
    return {
      parsedItems: [],
      fatalError: "JSON must be an array ([{ ... }]), even for a single product.",
    };
  }

  if (raw.length === 0) {
    return {
      parsedItems: [],
      fatalError: "JSON array is empty. Add at least one product object.",
    };
  }

  if (raw.length > MAX_IMPORT_ROWS) {
    return {
      parsedItems: [],
      fatalError: `Import exceeds the maximum of ${MAX_IMPORT_ROWS} products.`,
    };
  }

  const parsedItems = raw.map((entry, idx) => {
    const errors: string[] = [];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return {
        index: idx + 1,
        name: "",
        description: "",
        category: null,
        originalPrice: null,
        sellingPrice: null,
        errors: [`Record ${idx + 1}: Must be a JSON object with name, description, category, original_price, and selling_price.`],
      };
    }

    const record = entry as Record<string, unknown>;
    const unsupported = Object.keys(record).filter((k) => !ALLOWED_KEYS.has(k));
    if (unsupported.length > 0) {
      errors.push(`Unsupported fields: ${unsupported.join(", ")}.`);
    }

    const result = jsonProductItemSchema.safeParse(record);
    if (!result.success) {
      for (const issue of result.error.issues) {
        if (issue.code === "unrecognized_keys") continue;
        const field = issue.path[0] ? `${String(issue.path[0])}: ` : "";
        errors.push(`${field}${issue.message}`);
      }
    }

    const name = typeof record.name === "string" ? record.name.trim() : "";
    const description = typeof record.description === "string" ? record.description.trim() : "";
    const category =
      typeof record.category === "string" && record.category.trim() !== ""
        ? record.category.trim()
        : null;
    const originalPrice = typeof record.original_price === "number" && Number.isFinite(record.original_price)
      ? record.original_price
      : null;
    const sellingPrice = typeof record.selling_price === "number" && Number.isFinite(record.selling_price)
      ? record.selling_price
      : null;

    return {
      index: idx + 1,
      sku: typeof record.sku === "string" ? record.sku.trim().toUpperCase() : undefined,
      name,
      description,
      category,
      originalPrice,
      sellingPrice,
      errors,
    };
  });

  return { parsedItems };
}

export async function previewJsonProducts(rawText: string): Promise<JsonImportPreviewResult> {
  const { parsedItems, fatalError } = parseAndValidateJsonProducts(rawText);
  if (fatalError) {
    throw new AppError("VALIDATION_ERROR", fatalError, 400);
  }

  const supabase = await createClient();
  const needsNameMatches = parsedItems.some((item) => !item.sku && item.errors.length === 0);
  const [{ data: existingProducts, error }, { data: categoryRows, error: catError }, bySku] =
    await Promise.all([
      needsNameMatches ? productMatchQuery(supabase) : { data: [], error: null },
      supabase.from("categories").select("id, name"),
      loadProductsBySku(supabase, parsedItems.flatMap((item) => item.sku && item.errors.length === 0 ? [item.sku] : [])),
    ]);

  if (error || catError) {
    throw new AppError("DB_ERROR", "Failed to check existing products for duplicates.", 500);
  }

  const categoryByNormalizedName = new Map<string, { id: string; name: string }>();
  for (const cat of categoryRows ?? []) {
    categoryByNormalizedName.set(cat.name.trim().toLowerCase(), { id: cat.id, name: cat.name });
  }

  const byNormalizedName = new Map<string, DuplicateMatchCandidate[]>();
  for (const prod of existingProducts ?? []) {
    const key = normalizeProductName(prod.name);
    const list = byNormalizedName.get(key) ?? [];
    list.push(toProductMatch(prod));
    byNormalizedName.set(key, list);
  }

  const batchCounts = new Map<string, number>();
  const skuCounts = new Map<string, number>();
  for (const item of parsedItems) {
    if (item.errors.length === 0 && item.name) {
      const counts = item.sku ? skuCounts : batchCounts;
      const key = item.sku ?? normalizeProductName(item.name);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  const items: JsonImportPreviewItem[] = parsedItems.map((item) => {
    const itemErrors = [...item.errors];
    let resolvedCategory = item.category;
    let resolvedCategoryId: string | undefined;
    const skuMatch = item.sku ? bySku.get(item.sku) : undefined;
    const duplicateSku = item.sku !== undefined && (skuCounts.get(item.sku) ?? 0) > 1;

    if (item.sku && item.errors.length === 0) {
      if (duplicateSku) itemErrors.push(`SKU "${item.sku}" appears more than once. Use one row per product SKU.`);
      else if (!skuMatch) itemErrors.push(`Product SKU "${item.sku}" was not found. Check the SKU in Products.`);
      else if (skuMatch.status === "archived") itemErrors.push(`Product SKU "${item.sku}" is archived. Restore the product before importing updates.`);
      else if (skuMatch.variants.length === 0) itemErrors.push(`Product SKU "${item.sku}" has no active variant to update.`);
    }

    if (item.category) {
      const matched = categoryByNormalizedName.get(item.category.trim().toLowerCase());
      if (!matched) {
        itemErrors.push(
          `category: Unknown category "${item.category}". Choose an existing store category.`,
        );
      } else {
        resolvedCategory = matched.name;
        resolvedCategoryId = matched.id;
      }
    }

    if (itemErrors.length > 0) {
      return {
        ...item,
        category: resolvedCategory,
        errors: itemErrors,
        importStatus: "invalid",
        matches: [],
        duplicateInBatch: false,
        resolution: "skip",
      };
    }

    if (skuMatch) {
      return {
        ...item,
        category: resolvedCategory,
        categoryId: resolvedCategoryId,
        importStatus: "sku_match",
        matches: [skuMatch],
        duplicateInBatch: false,
        resolution: "update_existing",
        targetProductId: skuMatch.productId,
        targetVariantId: skuMatch.variants.length === 1 ? skuMatch.variants[0].id : undefined,
      };
    }

    const key = normalizeProductName(item.name);
    const matches = byNormalizedName.get(key) ?? [];
    const duplicateInBatch = (batchCounts.get(key) ?? 0) > 1;
    const hasDuplicate = matches.length > 0 || duplicateInBatch;
    const firstNonArchived = matches.find((m) => m.status !== "archived");

    return {
      ...item,
      category: resolvedCategory,
      categoryId: resolvedCategoryId,
      importStatus: hasDuplicate ? "possible_duplicate" : "new",
      matches,
      duplicateInBatch,
      resolution: hasDuplicate ? "skip" : "create_new",
      targetProductId: firstNonArchived?.productId,
      targetVariantId:
        firstNonArchived?.variants.length === 1 ? firstNonArchived.variants[0].id : undefined,
    };
  });

  return {
    items,
    counts: {
      total: items.length,
      new: items.filter((i) => i.importStatus === "new").length,
      matchedSku: items.filter((i) => i.importStatus === "sku_match").length,
      possibleDuplicate: items.filter((i) => i.importStatus === "possible_duplicate").length,
      invalid: items.filter((i) => i.importStatus === "invalid").length,
    },
  };
}

export const jsonCommitItemSchema = z.object({
  index: z.number().int().min(1),
  sku: productSku.optional(),
  name: jsonProductItemSchema.shape.name,
  description: jsonProductItemSchema.shape.description,
  category: jsonProductItemSchema.shape.category,
  categoryId: z.string().uuid().optional(),
  original_price: jsonProductItemSchema.shape.original_price,
  selling_price: jsonProductItemSchema.shape.selling_price,
  resolution: z.enum(["skip", "update_existing", "create_new"]),
  targetProductId: z.string().uuid().optional(),
  targetVariantId: z.string().uuid().optional(),
});

export async function commitJsonProducts(
  items: Array<z.infer<typeof jsonCommitItemSchema>>,
  operationId: string,
): Promise<JsonImportCommitResult> {
  const supabase = await createClient();
  const skus = items.flatMap((item) => item.sku && item.resolution !== "skip" ? [item.sku] : []);
  if (new Set(skus).size < skus.length) {
    throw new AppError("VALIDATION_ERROR", "Use one row per product SKU.", 400);
  }
  const bySku = await loadProductsBySku(supabase, skus);
  const resolvedItems = items.map((item) => {
    if (!item.sku || item.resolution === "skip") return item;
    const target = bySku.get(item.sku);
    const variant = item.targetVariantId
      ? target?.variants.find((candidate) => candidate.id === item.targetVariantId)
      : target?.variants.length === 1 ? target.variants[0] : undefined;
    if (item.resolution !== "update_existing" || !target || target.status === "archived" ||
      (item.targetProductId && item.targetProductId !== target.productId) || !variant) {
      throw new AppError("VALIDATION_ERROR", `Row ${item.index}: SKU "${item.sku}" or its selected variant is no longer valid for this update. Preview the JSON again.`, 400);
    }
    return { ...item, targetProductId: target.productId, targetVariantId: variant.id };
  });
  const { data, error } = await supabase.rpc("import_json_products", {
    p_items: resolvedItems,
    p_operation_id: operationId,
  });

  if (error) {
    if (error.code === "42501") {
      throw new AppError("FORBIDDEN", "An active administrator is required.", 403);
    }
    throw new AppError("IMPORT_FAILED", error.message || "Could not import JSON products.", 500);
  }

  return data as unknown as JsonImportCommitResult;
}
