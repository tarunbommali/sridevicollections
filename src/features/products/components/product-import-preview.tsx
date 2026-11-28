"use client";

import { useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TablePagination } from "@/components/shared/table-pagination";
import {
  importColumns,
  type ImportAction,
  type ImportColumn,
  type ImportPreview,
  type ImportPreviewRow,
} from "@/features/imports/columns";
import { cn } from "@/lib/utils";

type ResultFilter = "all" | ImportAction;

const BOOLEAN_COLUMNS = new Set<ImportColumn>([
  "requires_expiry",
  "is_featured",
  "is_clearance",
  "is_best_deal",
]);

const ACTION_LABELS: Record<ImportAction, string> = {
  create_draft: "New",
  update: "Updated",
  skipped: "Unchanged",
  error: "Invalid",
};

const COLUMN_META: Record<
  ImportColumn,
  { label: string; widthClass: string; numeric?: boolean; currency?: boolean }
> = {
  sku: { label: "SKU", widthClass: "w-[110px] min-w-[110px]" },
  name: { label: "Name", widthClass: "w-[240px] min-w-[240px]" },
  category: { label: "Category", widthClass: "w-[150px] min-w-[150px]" },
  brand: { label: "Brand", widthClass: "w-[120px] min-w-[120px]" },
  description: { label: "Description", widthClass: "w-[240px] min-w-[240px]" },
  variant_sku: { label: "Variant SKU", widthClass: "w-[140px] min-w-[140px]" },
  variant_name: { label: "Variant name", widthClass: "w-[130px] min-w-[130px]" },
  selling_unit: { label: "Selling unit", widthClass: "w-[100px] min-w-[100px]" },
  units_per_pack: { label: "Units per pack", widthClass: "w-[110px] min-w-[110px]", numeric: true },
  purchase_cost: { label: "Purchase cost", widthClass: "w-[110px] min-w-[110px]", numeric: true, currency: true },
  original_price: { label: "Original price", widthClass: "w-[110px] min-w-[110px]", numeric: true, currency: true },
  stock_quantity: { label: "Stock quantity", widthClass: "w-[110px] min-w-[110px]", numeric: true },
  low_stock_threshold: { label: "Low stock threshold", widthClass: "w-[130px] min-w-[130px]", numeric: true },
  requires_expiry: { label: "Requires expiry", widthClass: "w-[120px] min-w-[120px]" },
  expiry_date: { label: "Expiry date", widthClass: "w-[120px] min-w-[120px]" },
  is_featured: { label: "Featured", widthClass: "w-[100px] min-w-[100px]" },
  is_clearance: { label: "Clearance", widthClass: "w-[100px] min-w-[100px]" },
  is_best_deal: { label: "Best deal", widthClass: "w-[110px] min-w-[110px]" },
  status: { label: "Product status", widthClass: "w-[120px] min-w-[120px]" },
  image_filename: { label: "Image filename", widthClass: "w-[200px] min-w-[200px]" },
};

function getRawCellValue(row: ImportPreviewRow, column: ImportColumn): string {
  if (row.values && column in row.values) {
    return row.values[column] ?? "";
  }
  switch (column) {
    case "sku": return row.sku ?? "";
    case "variant_sku": return row.variantSku ?? "";
    case "name": return row.name ?? "";
    case "category": return row.category ?? "";
    case "original_price": return row.originalPrice ?? "";
    case "stock_quantity": return row.stockQuantity ?? "";
    case "image_filename": return row.imageFilename ?? "";
    default: return "";
  }
}

function formatCellValue(column: ImportColumn, raw: string): string {
  if (raw === "") return "—";
  if (raw === "__CLEAR__") return "Clear";
  if (BOOLEAN_COLUMNS.has(column)) {
    const lower = raw.toLowerCase();
    if (lower === "true" || lower === "yes" || lower === "1") return "Yes";
    if (lower === "false" || lower === "no" || lower === "0") return "No";
  }
  if (COLUMN_META[column].currency && /^\d+$/.test(raw)) {
    return `₹${raw}`;
  }
  return raw;
}

function isInvalidColumn(row: ImportPreviewRow, column: ImportColumn): boolean {
  if (row.action !== "error" || !row.errors.length) return false;
  return row.errors.some(
    (err) => err.startsWith(`${column}:`) || err.includes(`${column} `),
  );
}

interface ProductImportPreviewProps {
  preview: ImportPreview;
  busy?: "preview" | "commit" | "sheet";
  onClosePreview: () => void;
  onReviewConfirm: () => void;
  onDownloadErrors: () => void;
}

export function ProductImportPreview({
  preview,
  busy,
  onClosePreview,
  onReviewConfirm,
  onDownloadErrors,
}: ProductImportPreviewProps) {
  const [filter, setFilter] = useState<ResultFilter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [expandedDescriptionRow, setExpandedDescriptionRow] = useState<number | null>(null);

  const totalRecords = preview.rows.length;
  const totalChanges = preview.counts.created + preview.counts.updated;
  const noChanges = totalChanges === 0 && preview.counts.invalid === 0;

  const filteredRows =
    filter === "all"
      ? preview.rows
      : preview.rows.filter((row) => row.action === filter);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = filteredRows.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const filters: Array<{ id: ResultFilter; label: string; count: number }> = [
    { id: "all", label: "All", count: totalRecords },
    { id: "create_draft", label: "New", count: preview.counts.created },
    { id: "update", label: "Updated", count: preview.counts.updated },
    { id: "skipped", label: "Unchanged", count: preview.counts.skipped },
    { id: "error", label: "Invalid", count: preview.counts.invalid },
  ];

  const canConfirm =
    !busy &&
    Boolean(preview.operationId) &&
    preview.counts.invalid === 0 &&
    totalChanges > 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Header & compact clickable filter tabs */}
      <div className="shrink-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">Import preview</h3>
          <div className="flex items-center gap-2">
            {preview.counts.invalid > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-9 rounded-md normal-case tracking-normal"
                onClick={onDownloadErrors}
              >
                Download Error Report
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close preview"
              disabled={busy === "commit"}
              onClick={onClosePreview}
              className="size-9 rounded-md text-muted-foreground"
            >
              <X aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Filter preview by import status"
            className="flex flex-wrap items-center gap-1.5"
          >
            {filters.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setFilter(item.id);
                    setPage(1);
                  }}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted/70",
                  )}
                >
                  <span>{item.label}</span>
                  <span className="tabular-nums">({item.count})</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scrollable spreadsheet-style table */}
      <div className="admin-table-scroll min-h-0 max-h-[min(58dvh,34rem)] flex-1 rounded-lg border border-border bg-card">
        <table className="w-full min-w-max border-collapse text-left text-sm">
          <caption className="sr-only">Product import preview</caption>
          <thead className="sticky top-0 z-20 bg-secondary text-xs font-semibold text-foreground">
            <tr className="border-b border-border">
              <th
                scope="col"
                className="w-16 min-w-16 bg-secondary px-3 py-2.5 text-left md:sticky md:left-0 md:z-30"
              >
                Row
              </th>
              {importColumns.map((column) => {
                const meta = COLUMN_META[column];
                const isStickySku = column === "sku";
                return (
                  <th
                    key={column}
                    scope="col"
                    className={cn(
                      "whitespace-nowrap bg-secondary px-3 py-2.5",
                      meta.widthClass,
                      meta.numeric && "text-right",
                      isStickySku && "md:sticky md:left-16 md:z-30 md:border-r md:border-border",
                    )}
                  >
                    {meta.label}
                  </th>
                );
              })}
              <th
                scope="col"
                className="min-w-[160px] whitespace-nowrap bg-secondary px-3 py-2.5 md:sticky md:right-0 md:z-30 md:border-l md:border-border"
              >
                Import status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={importColumns.length + 2}
                  className="px-4 py-8 text-center text-sm text-muted-foreground"
                >
                  No records match this filter.
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => {
                const rowBg =
                  row.action === "error"
                    ? "bg-destructive/5"
                    : row.action === "create_draft"
                      ? "bg-emerald-50/40"
                      : "bg-card";
                const stickyBg =
                  row.action === "error"
                    ? "md:bg-[#FDF5F5]"
                    : row.action === "create_draft"
                      ? "md:bg-[#F7FCF9]"
                      : "md:bg-card";

                return (
                  <tr
                    key={row.rowNumber}
                    className={cn("min-h-11 align-top transition-colors hover:bg-muted/40", rowBg)}
                  >
                    <td
                      className={cn(
                        "px-3 py-2.5 text-xs font-medium tabular-nums text-muted-foreground md:sticky md:left-0 md:z-10",
                        stickyBg,
                      )}
                    >
                      {row.rowNumber}
                    </td>

                    {importColumns.map((column) => {
                      const meta = COLUMN_META[column];
                      const raw = getRawCellValue(row, column);
                      const formatted = formatCellValue(column, raw);
                      const changed =
                        row.action === "update" &&
                        Boolean(row.changedColumns?.includes(column));
                      const invalid = isInvalidColumn(row, column);
                      const prevRaw = row.previousValues?.[column];
                      const prevFormatted =
                        prevRaw !== undefined && prevRaw !== ""
                          ? formatCellValue(column, prevRaw)
                          : null;
                      const isDescription = column === "description";
                      const expanded =
                        isDescription && expandedDescriptionRow === row.rowNumber;
                      const isStickySku = column === "sku";

                      return (
                        <td
                          key={column}
                          className={cn(
                            "px-3 py-2.5 text-[13px]",
                            meta.widthClass,
                            meta.numeric && "text-right tabular-nums",
                            isStickySku &&
                              cn("font-medium md:sticky md:left-16 md:z-10 md:border-r md:border-border", stickyBg),
                            changed && "bg-emerald-50 font-medium text-emerald-900",
                            invalid && "bg-destructive/10 font-medium text-destructive",
                          )}
                        >
                          {changed && prevFormatted ? (
                            <span className="inline-flex flex-wrap items-center gap-1">
                              <span className="text-muted-foreground line-through">
                                {prevFormatted}
                              </span>
                              <span aria-hidden="true">→</span>
                              <span>{formatted}</span>
                            </span>
                          ) : isDescription && raw.length > 48 ? (
                            <div>
                              <span
                                title={raw}
                                className={expanded ? "whitespace-pre-wrap break-words" : "line-clamp-1"}
                              >
                                {raw}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedDescriptionRow(expanded ? null : row.rowNumber)
                                }
                                className="mt-0.5 text-[11px] font-medium text-primary hover:underline"
                              >
                                {expanded ? "Show less" : "View full"}
                              </button>
                            </div>
                          ) : (
                            <span className={raw === "" ? "text-muted-foreground" : undefined}>
                              {formatted}
                            </span>
                          )}
                        </td>
                      );
                    })}

                    <td
                      className={cn(
                        "min-w-[160px] px-3 py-2.5 text-[13px] md:sticky md:right-0 md:z-10 md:border-l md:border-border",
                        stickyBg,
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                          row.action === "create_draft" && "bg-emerald-100 text-emerald-800",
                          row.action === "update" && "bg-blue-100 text-blue-800",
                          row.action === "skipped" && "bg-muted text-muted-foreground",
                          row.action === "error" && "bg-destructive/15 text-destructive",
                        )}
                      >
                        {ACTION_LABELS[row.action]}
                      </span>
                      {row.errors.length > 0 && (
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-destructive">
                          {row.errors.map((message, index) => (
                            <li key={index}>{message}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination below table */}
      <div className="shrink-0">
        <TablePagination
          total={filteredRows.length}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      </div>

      {/* Fixed bottom action bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div aria-live="polite" className="text-xs text-muted-foreground">
          {noChanges ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <CheckCircle2 aria-hidden="true" className="size-4 text-success-text" />
              Your catalogue is up to date. No changes to import.
            </span>
          ) : (
            <span>
              Showing {visibleRows.length} of {filteredRows.length} records · {totalChanges} proposed {totalChanges === 1 ? "change" : "changes"}
              {preview.counts.invalid > 0 ? ` · ${preview.counts.invalid} invalid records` : ""}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy === "commit"}
            onClick={onClosePreview}
            className="rounded-lg normal-case tracking-normal"
          >
            Close preview
          </Button>
          {!preview.committed && (
            <Button
              type="button"
              disabled={!canConfirm}
              onClick={onReviewConfirm}
              className="rounded-lg normal-case tracking-normal"
            >
              Review &amp; confirm
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
