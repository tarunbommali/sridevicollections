export const importColumns = [
  "sku", "name", "category", "brand", "description", "variant_sku",
  "variant_name", "selling_unit", "units_per_pack", "purchase_cost",
  "original_price", "stock_quantity", "low_stock_threshold", "requires_expiry",
  "expiry_date", "is_featured", "is_clearance", "is_best_deal", "status",
  "image_filename",
] as const;

export type ImportColumn = (typeof importColumns)[number];

export type ImportAction = "create_draft" | "update" | "skipped" | "error";

export interface ImportPreviewRow {
  rowNumber: number;
  sku: string;
  variantSku: string;
  name: string;
  category: string;
  originalPrice: string;
  stockQuantity: string;
  imageFilename: string;
  values?: Partial<Record<ImportColumn, string>>;
  previousValues?: Partial<Record<ImportColumn, string>>;
  changedColumns?: ImportColumn[];
  action: ImportAction;
  errors: string[];
}

export interface ImportPreview {
  rows: ImportPreviewRow[];
  counts: { created: number; updated: number; invalid: number; skipped: number };
  stockMovementsRecorded: number;
  committed: boolean;
  operationId?: string;
  batchRecords?: Array<{
    rowNumber: number;
    values: Record<string, string>;
    errors: string[];
  }>;
}
