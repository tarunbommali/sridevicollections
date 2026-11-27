import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { buildProductsXlsx, rowsToSafeCsv } from "@/features/imports/spreadsheet";
import { importColumns } from "@/features/imports/columns";

const EXPORT_PAGE_SIZE = 500;

async function readAll<T>(query: (start: number, end: number) => PromiseLike<{
  data: T[] | null;
  error: unknown;
}>): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; ; start += EXPORT_PAGE_SIZE) {
    const { data, error } = await query(start, start + EXPORT_PAGE_SIZE - 1);
    if (error || !data) throw new AppError("DB_ERROR", "Failed to export products.", 500);
    rows.push(...data);
    if (data.length < EXPORT_PAGE_SIZE) return rows;
  }
}

export async function exportAllProducts(format: "csv" | "xlsx") {
  const supabase = await createClient();
  const [products, variants, categories] = await Promise.all([
    readAll((start, end) => supabase.from("products").select("*").order("id").range(start, end)),
    readAll((start, end) => supabase.from("product_variants").select("*").order("id").range(start, end)),
    readAll((start, end) => supabase.from("categories").select("id, name").order("id").range(start, end)),
  ]);
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const variantsByProduct = new Map<string, (typeof variants)[number][]>();
  for (const variant of variants) {
    if (variant.is_active === false) continue;
    const group = variantsByProduct.get(variant.product_id) ?? [];
    group.push(variant);
    variantsByProduct.set(variant.product_id, group);
  }
  const rows = products.flatMap((product) => {
    const group = variantsByProduct.get(product.id) ?? [null];
    return group.map((variant) => [
      product.sku, product.name, categoryNames.get(product.category_id) ?? "",
      product.brand, product.description, variant?.sku ?? null, variant?.name ?? null,
      variant?.selling_unit ?? null, variant?.units_per_pack ?? null,
      variant?.purchase_cost ?? null, variant?.selling_price ?? null, variant?.original_price ?? null,
      product.type === "combo" ? null : variant?.stock_quantity ?? null,
      variant?.low_stock_threshold ?? null, product.requires_expiry, variant?.expiry_date ?? null,
      product.is_featured, product.is_clearance, product.is_best_deal, product.status,
      variant?.import_image_filename ?? null,
    ]);
  });
  return format === "xlsx" ? buildProductsXlsx(rows) : rowsToSafeCsv(importColumns, rows);
}

export async function exportStockMovementsCsv(): Promise<string> {
  const supabase = await createClient();
  const { data: movements, error } = await supabase
    .from("stock_movements")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to export stock movements.", 500);
  }

  const headers = [
    "id",
    "operation_id",
    "variant_id",
    "reason",
    "previous_quantity",
    "quantity_change",
    "new_quantity",
    "unit_sale_price",
    "sale_amount",
    "notes",
    "created_at",
  ];

  const rows = (movements ?? []).map((m) => [
    m.id,
    m.operation_id,
    m.variant_id,
    m.reason,
    m.previous_quantity ?? "",
    m.quantity_change,
    m.new_quantity,
    m.unit_sale_price ?? "",
    m.sale_amount ?? "",
    m.notes ?? "",
    m.created_at,
  ]);

  return rowsToSafeCsv(headers, rows);
}
