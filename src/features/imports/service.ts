import { createHash } from "node:crypto";
import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { slugify } from "@/lib/validation/slug";
import { productStatusSchema, sellingUnitSchema } from "@/features/products/schemas";
import { z } from "zod";
import type { Json } from "@/types/database.types";
import { importColumns, type ImportColumn, type ImportPreview, type ImportPreviewRow } from "./columns";
import { IMPORT_BATCH_SIZE, type SpreadsheetRow } from "./spreadsheet";

const sku = z.string().regex(/^[A-Z0-9-]{2,40}$/, "Use 2–40 letters, digits or hyphens.");
const integer = z.string().regex(/^\d+$/, "Use a whole number.").transform(Number)
  .pipe(z.number().int().min(0).max(2147483647));
const bool = z.enum(["true", "false", "yes", "no", "1", "0"])
  .transform((value) => ["true", "yes", "1"].includes(value));
const clearable = (max: number) => z.string().max(max)
  .transform((value) => value === "__CLEAR__" ? null : value);

const rowSchema = z.object({
  sku,
  variant_sku: sku.optional(),
  name: z.string().min(2).max(120).optional(),
  category: z.string().max(120).optional(),
  brand: clearable(80).optional(),
  description: clearable(2000).optional(),
  variant_name: z.string().max(80).optional(),
  selling_unit: sellingUnitSchema.optional(),
  units_per_pack: integer.refine((value) => value > 0, "Use at least 1.").optional(),
  purchase_cost: integer.optional(),
  original_price: integer.optional(),
  stock_quantity: integer.optional(),
  low_stock_threshold: integer.optional(),
  requires_expiry: bool.optional(),
  expiry_date: z.iso.date().refine((value) => !value.startsWith("0000"), "Use a valid date.").optional(),
  is_featured: bool.optional(),
  is_clearance: bool.optional(),
  is_best_deal: bool.optional(),
  status: productStatusSchema.optional(),
  image_filename: z.string().max(255).regex(/^[^/\\\u0000-\u001f]+$/, "Use a filename without a path.").optional(),
});

const productFields = [
  "name", "category", "brand", "description", "requires_expiry",
  "is_featured", "is_clearance", "is_best_deal",
] as const;

export function validateImportRecords(records: SpreadsheetRow[]) {
  const variantRows = new Map<string, number>();
  const productValues = new Map<string, Map<string, unknown>>();

  return records.map(({ rowNumber, values, errors }) => {
    const cells = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value !== ""),
    );
    for (const key of ["sku", "variant_sku"]) {
      if (cells[key]) cells[key] = cells[key].toUpperCase();
    }
    for (const key of ["selling_unit", "requires_expiry", "is_featured", "is_clearance", "is_best_deal", "status"]) {
      if (cells[key]) cells[key] = cells[key].toLowerCase();
    }

    const parsed = rowSchema.safeParse(cells);
    const rowErrors = [...errors];
    if (!parsed.success) {
      rowErrors.push(...parsed.error.issues.map((issue) => `${String(issue.path[0])}: ${issue.message}`));
    }
    if (parsed.success) {
      const data = parsed.data;
      const variantKey = data.variant_sku ?? `product:${data.sku}`;
      const firstVariantRow = variantRows.get(variantKey);
      if (firstVariantRow !== undefined) {
        rowErrors.push(`Duplicate variant_sku already used on row ${firstVariantRow}.`);
      } else {
        variantRows.set(variantKey, rowNumber);
      }
      if (!data.variant_sku && [
        data.variant_name, data.selling_unit, data.units_per_pack, data.purchase_cost,
        data.original_price, data.stock_quantity, data.low_stock_threshold, data.expiry_date, data.image_filename,
      ].some((value) => value !== undefined)) {
        rowErrors.push("variant_sku is required when variant fields are supplied.");
      }
      const fields = productValues.get(data.sku) ?? new Map();
      productValues.set(data.sku, fields);
      for (const key of productFields) {
        const value = key === "category" ? data.category?.toLowerCase() : data[key];
        if (value === undefined) continue;
        if (fields.has(key) && fields.get(key) !== value) {
          rowErrors.push(`${key} conflicts with another row for product ${data.sku}.`);
        }
        fields.set(key, value);
      }
    }

    const rowValues: Partial<Record<ImportColumn, string>> = {};
    for (const column of importColumns) {
      rowValues[column] = cells[column] ?? "";
    }

    const row: ImportPreviewRow = {
      rowNumber,
      sku: cells.sku ?? "",
      variantSku: cells.variant_sku ?? "",
      name: cells.name ?? "",
      category: cells.category ?? "",
      originalPrice: cells.original_price ?? "",
      stockQuantity: cells.stock_quantity ?? "",
      imageFilename: cells.image_filename ?? "",
      values: rowValues,
      action: rowErrors.length ? "error" : "skipped",
      errors: rowErrors,
    };
    return { row, data: parsed.success ? {
      ...parsed.data,
      slug: `${slugify(parsed.data.name ?? "") || "product"}-${parsed.data.sku.toLowerCase()}`,
    } : undefined };
  });
}

const outcomeSchema = z.object({
  committed: z.boolean(),
  stockMovementsRecorded: z.number().int(),
  rows: z.array(z.object({
    rowNumber: z.number().int(),
    action: z.enum(["create_draft", "update", "skipped", "error"]),
    errors: z.array(z.string()),
  })),
});

export function deriveBatchOperationId(operationId: string, batchIndex: number): string {
  const hex = createHash("sha256")
    .update(`${operationId}:batch:${batchIndex}`)
    .digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

async function callImportRpc(
  supabase: Awaited<ReturnType<typeof createClient>>,
  payload: Record<string, unknown>[],
  operationId: string,
  commit: boolean,
) {
  const { data, error } = await supabase.rpc("import_products", {
    p_rows: payload as Json,
    p_operation_id: operationId,
    p_commit: commit,
  });
  if (error?.code === "23505") {
    throw new AppError("IMPORT_CONFLICT", "Import conflicts with another change. Preview the file again.", 409);
  }
  if (error?.code === "42501") {
    throw new AppError("FORBIDDEN", "An active administrator is required.", 403);
  }
  if (error?.code === "PGRST202") {
    throw new AppError(
      "IMPORT_DATABASE_SETUP_REQUIRED",
      "The product import function is unavailable. Verify that migration 20261126000013 is applied to the Supabase project used by this app.",
      503,
    );
  }
  const outcome = outcomeSchema.safeParse(data);
  if (error || !outcome.success) {
    console.error("Product import RPC failed", {
      code: error ? error.code || "NO_DATABASE_CODE" : "INVALID_RPC_RESPONSE",
      mode: commit ? "commit" : "preview",
      operationId,
    });
    throw new AppError("IMPORT_FAILED", "Could not process the product import.", 500);
  }
  return outcome.data;
}

const BOOLEAN_COLUMNS = new Set<ImportColumn>([
  "requires_expiry",
  "is_featured",
  "is_clearance",
  "is_best_deal",
]);

function normalizeDiffValue(column: ImportColumn, raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  if (value === "__CLEAR__") return "";
  if (BOOLEAN_COLUMNS.has(column)) {
    const lower = value.toLowerCase();
    if (lower === "true" || lower === "yes" || lower === "1") return "true";
    if (lower === "false" || lower === "no" || lower === "0") return "false";
  }
  if (column === "category") return value.toLowerCase();
  if (column === "selling_unit" || column === "status") return value.toLowerCase();
  return value;
}

async function attachUpdateDiffs(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: ImportPreviewRow[],
) {
  const updateVariantSkus = Array.from(
    new Set(rows.filter((row) => row.action === "update" && row.variantSku).map((row) => row.variantSku)),
  );
  if (!updateVariantSkus.length || typeof supabase.from !== "function") return;

  try {
    const { data, error } = await supabase
      .from("product_variants")
      .select(
        "sku, name, selling_unit, units_per_pack, purchase_cost, original_price, stock_quantity, low_stock_threshold, expiry_date, products(sku, name, brand, description, requires_expiry, is_featured, is_clearance, is_best_deal, status, categories(name))",
      )
      .in("sku", updateVariantSkus);

    if (error || !data?.length) return;

    type ExistingVariant = (typeof data)[number];
    const byVariantSku = new Map<string, ExistingVariant>(
      data.map((item) => [item.sku.toUpperCase(), item]),
    );

    for (const row of rows) {
      if (row.action !== "update" || !row.values) continue;
      const existing = byVariantSku.get(row.variantSku.toUpperCase());
      if (!existing) continue;
      const product = Array.isArray(existing.products) ? existing.products[0] : existing.products;
      const category = product
        ? Array.isArray(product.categories)
          ? product.categories[0]
          : product.categories
        : null;

      const currentMap: Partial<Record<ImportColumn, string>> = {
        sku: product?.sku ?? "",
        name: product?.name ?? "",
        category: category?.name ?? "",
        brand: product?.brand ?? "",
        description: product?.description ?? "",
        variant_sku: existing.sku,
        variant_name: existing.name ?? "",
        selling_unit: existing.selling_unit ?? "",
        units_per_pack: existing.units_per_pack != null ? String(existing.units_per_pack) : "",
        purchase_cost: existing.purchase_cost != null ? String(existing.purchase_cost) : "",
        original_price: existing.original_price != null ? String(existing.original_price) : "",
        stock_quantity: existing.stock_quantity != null ? String(existing.stock_quantity) : "",
        low_stock_threshold: existing.low_stock_threshold != null ? String(existing.low_stock_threshold) : "",
        requires_expiry: product?.requires_expiry != null ? String(product.requires_expiry) : "",
        expiry_date: existing.expiry_date ?? "",
        is_featured: product?.is_featured != null ? String(product.is_featured) : "",
        is_clearance: product?.is_clearance != null ? String(product.is_clearance) : "",
        is_best_deal: product?.is_best_deal != null ? String(product.is_best_deal) : "",
        status: product?.status ?? "",
      };

      const changedColumns: ImportColumn[] = [];
      const previousValues: Partial<Record<ImportColumn, string>> = {};
      for (const col of importColumns) {
        if (col === "sku" || col === "variant_sku" || col === "image_filename") continue;
        const incomingRaw = row.values[col] ?? "";
        if (!incomingRaw.trim()) continue;
        const prevRaw = currentMap[col] ?? "";
        if (normalizeDiffValue(col, incomingRaw) !== normalizeDiffValue(col, prevRaw)) {
          changedColumns.push(col);
          previousValues[col] = prevRaw;
        }
      }

      if (changedColumns.length) {
        row.changedColumns = changedColumns;
        row.previousValues = previousValues;
      }
    }
  } catch {
    // Diff highlighting is a non-blocking preview enhancement.
  }
}

export async function runProductImport(
  records: SpreadsheetRow[],
  operationId: string,
  commit: boolean,
): Promise<ImportPreview> {
  const entries = validateImportRecords(records);
  // A product may use multiple rows. Let any consistent row supply its shared fields.
  const shared = new Map<string, Record<string, unknown>>();
  for (const { row, data } of entries) {
    if (!data || row.errors.length) continue;
    const fields = shared.get(row.sku) ?? {};
    for (const key of productFields) {
      if (data[key] !== undefined) fields[key] = data[key];
    }
    if (data.name) fields.slug = data.slug;
    shared.set(row.sku, fields);
  }
  const payload = entries.map(({ row, data }) => ({
    rowNumber: row.rowNumber,
    errors: row.errors,
    ...(!row.errors.length && data ? { ...data, ...shared.get(row.sku) } : {}),
  }));
  const supabase = await createClient();

  const mergedRows: Array<z.infer<typeof outcomeSchema>["rows"][number]> = [];
  let stockMovementsRecorded = 0;
  let committed = commit;

  if (payload.length <= IMPORT_BATCH_SIZE) {
    const outcome = await callImportRpc(supabase, payload, operationId, commit);
    mergedRows.push(...outcome.rows);
    stockMovementsRecorded = outcome.stockMovementsRecorded;
    committed = outcome.committed;
  } else {
    for (let i = 0; i < payload.length; i += IMPORT_BATCH_SIZE) {
      const batchIndex = Math.floor(i / IMPORT_BATCH_SIZE);
      const batchOpId = deriveBatchOperationId(operationId, batchIndex);
      const outcome = await callImportRpc(
        supabase,
        payload.slice(i, i + IMPORT_BATCH_SIZE),
        batchOpId,
        commit,
      );
      mergedRows.push(...outcome.rows);
      stockMovementsRecorded += outcome.stockMovementsRecorded;
      committed = committed && outcome.committed;
    }
  }

  const byRow = new Map(mergedRows.map((row) => [row.rowNumber, row]));
  const rows: ImportPreviewRow[] = entries.map(({ row }) => ({ ...row, ...byRow.get(row.rowNumber) }));
  if (!commit) {
    await attachUpdateDiffs(supabase, rows);
  }
  const products = new Map<string, ImportPreviewRow["action"]>();
  const priority = { skipped: 0, update: 1, create_draft: 2, error: 3 };
  for (const row of rows) {
    const key = row.sku || `row-${row.rowNumber}`;
    const previous = products.get(key);
    if (!previous || priority[row.action] > priority[previous]) products.set(key, row.action);
  }
  const counts = { created: 0, updated: 0, invalid: 0, skipped: 0 };
  const countKey = { create_draft: "created", update: "updated", error: "invalid", skipped: "skipped" } as const;
  for (const action of products.values()) counts[countKey[action]]++;
  return {
    committed,
    stockMovementsRecorded,
    rows,
    counts,
    operationId,
    ...(records.length > IMPORT_BATCH_SIZE ? { batchRecords: records } : {}),
  };
}
