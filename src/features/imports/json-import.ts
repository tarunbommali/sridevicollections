import { z } from "zod";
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
  MASTER_JSON_PRODUCT_PROMPT,
  type DuplicateMatchCandidate,
  type DuplicateResolution,
  type JsonImportCommitResult,
  type JsonImportPreviewItem,
  type JsonImportPreviewResult,
  type JsonImportStatus,
} from "./json-constants";

const ALLOWED_KEYS = new Set([
  "name",
  "description",
  "category",
  "original_price",
  "selling_price",
]);

const jsonProductItemSchema = z
  .object({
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
  const [{ data: existingProducts, error }, { data: categoryRows, error: catError }] =
    await Promise.all([
      supabase
        .from("products")
        .select(
          "id, sku, name, status, categories(name), product_variants(id, sku, name, original_price, selling_price, is_default)",
        ),
      supabase.from("categories").select("id, name"),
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
    const cat = Array.isArray(prod.categories) ? prod.categories[0] : prod.categories;
    const variants = (prod.product_variants ?? []).map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      originalPrice: v.original_price,
      sellingPrice: v.selling_price,
    }));
    const list = byNormalizedName.get(key) ?? [];
    list.push({
      productId: prod.id,
      sku: prod.sku,
      name: prod.name,
      status: prod.status,
      categoryName: cat?.name ?? null,
      variants,
    });
    byNormalizedName.set(key, list);
  }

  const batchCounts = new Map<string, number>();
  for (const item of parsedItems) {
    if (item.errors.length === 0 && item.name) {
      const key = normalizeProductName(item.name);
      batchCounts.set(key, (batchCounts.get(key) ?? 0) + 1);
    }
  }

  const items: JsonImportPreviewItem[] = parsedItems.map((item) => {
    const itemErrors = [...item.errors];
    let resolvedCategory = item.category;
    let resolvedCategoryId: string | undefined;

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
      possibleDuplicate: items.filter((i) => i.importStatus === "possible_duplicate").length,
      invalid: items.filter((i) => i.importStatus === "invalid").length,
    },
  };
}

export const jsonCommitItemSchema = z.object({
  index: z.number().int().min(1),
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
  const { data, error } = await supabase.rpc("import_json_products", {
    p_items: items,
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
