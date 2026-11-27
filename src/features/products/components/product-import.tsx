"use client";

import { useRef, useState } from "react";
import Papa from "papaparse";
import { Check, CloudUpload, Copy, Download, ExternalLink, FileSpreadsheet, Info, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ImportPreview } from "@/features/imports/columns";
import { cn } from "@/lib/utils";

const BATCH_SIZE = 200;

const labels = {
  create_draft: "New draft",
  update: "Update",
  skipped: "Unchanged",
  error: "Invalid",
};

interface BatchProgress {
  total: number;
  processed: number;
  currentBatch: number;
  totalBatches: number;
  created: number;
  updated: number;
  unchanged: number;
  failed: number;
  failedBatchIndex: number | null;
}

function downloadErrors(preview: ImportPreview) {
  const csvCell = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value.trimStart()) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const rows = preview.rows.filter((row) => row.errors.length).map((row) =>
    [String(row.rowNumber), row.sku, row.variantSku, row.errors.join("; ")].map(csvCell).join(","),
  );
  const url = URL.createObjectURL(new Blob(
    [["row,sku,variant_sku,errors", ...rows].join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  ));
  const link = document.createElement("a");
  link.href = url;
  link.download = "sridevi-import-errors.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ProductImport({
  onCommitted,
  onError,
  initialGoogleSheet,
}: {
  onCommitted: () => Promise<void>;
  onError: (error: string | null) => void;
  initialGoogleSheet?: { url: string | null; lastFetchedAt: string | null };
}) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<"file" | "google_sheets">("file");
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<ImportPreview>();
  const [busy, setBusy] = useState<"preview" | "commit" | "sheet">();
  const [fileError, setFileError] = useState<string>();
  const [isDragging, setIsDragging] = useState(false);
  const [batchProgress, setBatchProgress] = useState<BatchProgress | null>(null);

  const [sheetUrl, setSheetUrl] = useState<string | null>(initialGoogleSheet?.url ?? null);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(initialGoogleSheet?.lastFetchedAt ?? null);
  const [editingSheet, setEditingSheet] = useState(false);
  const [sheetInput, setSheetInput] = useState(initialGoogleSheet?.url ?? "");
  const [syncCopied, setSyncCopied] = useState(false);

  const input = useRef<HTMLInputElement>(null);
  const dropArea = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(false);

  function resetFile() {
    setFile(undefined);
    setPreview(undefined);
    setFileError(undefined);
    setIsDragging(false);
    setBatchProgress(null);
    onError(null);
    if (input.current) input.current.value = "";
  }

  function selectFiles(files: FileList | null) {
    if (busyRef.current || !files?.length) return;
    const selected = files[0];
    const onlyOne = files.length === 1;
    resetFile();
    if (!onlyOne) {
      setFileError("Select one file at a time.");
      return;
    }
    setFile(selected);
    if (!/\.(csv|xlsx)$/i.test(selected.name)) {
      setFileError("Only CSV (.csv) and Excel (.xlsx) files are supported.");
      return;
    }
    if (selected.size === 0) {
      setFileError("This file is empty. Add product rows and try again.");
      return;
    }
    void process(selected, "preview");
  }

  async function process(selected: File, mode: "preview" | "commit") {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(mode);
    if (mode === "commit") onError(null);
    const reportError = mode === "preview" ? setFileError : onError;
    try {
      const form = new FormData();
      form.set("file", selected);
      if (mode === "commit" && preview?.operationId) {
        form.set("operationId", preview.operationId);
        form.set("confirmed", "true");
      }
      const response = await fetch(`/api/v1/admin/import/${mode}`, { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok || !result.success) {
        reportError(result.error?.message ?? "Could not process the import.");
        return;
      }
      const outcome: ImportPreview = result.data;
      setPreview(outcome);
      if (outcome.committed) {
        try {
          await onCommitted();
        } catch {
          onError("Products were saved. Refresh the page to update the product list.");
        }
      }
    } catch {
      reportError(mode === "commit"
        ? "The save result could not be confirmed. Retry this import to check its result."
        : "Could not preview the file. Try again.");
    } finally {
      setBusy(undefined);
      busyRef.current = false;
    }
  }

  async function fetchFromGoogleSheets() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy("preview");
    setFileError(undefined);
    setBatchProgress(null);
    onError(null);
    try {
      const response = await fetch("/api/v1/admin/import/google-sheets", { method: "POST" });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setFileError(result.error?.message ?? "Could not fetch products from Google Sheets.");
        return;
      }
      const outcome = result.data as ImportPreview & { fetchedAt?: string };
      setPreview(outcome);
      if (outcome.fetchedAt) setLastFetchedAt(outcome.fetchedAt);
    } catch {
      setFileError("Could not connect to Google Sheets. Try again.");
    } finally {
      setBusy(undefined);
      busyRef.current = false;
    }
  }

  async function copyInventoryForSheet() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy("sheet");
    setFileError(undefined);
    try {
      const response = await fetch("/api/v1/admin/export/products");
      if (!response.ok) {
        setFileError("Could not export latest products and inventory.");
        return;
      }
      const csvText = await response.text();
      const parsed = Papa.parse<string[]>(csvText, { skipEmptyLines: false });
      const tsv = parsed.data
        .map((row) =>
          row.map((cell) => String(cell ?? "").replace(/[\t\r\n]+/g, " ")).join("\t"),
        )
        .join("\n");
      await navigator.clipboard.writeText(tsv);
      setSyncCopied(true);
      window.setTimeout(() => setSyncCopied(false), 4000);
    } catch {
      setFileError("Could not copy inventory to clipboard. Use Export CSV instead.");
    } finally {
      setBusy(undefined);
      busyRef.current = false;
    }
  }

  async function saveSheetConfig() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy("sheet");
    setFileError(undefined);
    try {
      const response = await fetch("/api/v1/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ googleSheetsImportUrl: sheetInput.trim() || null }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setFileError(result.error?.message ?? "Could not validate Google Sheet.");
        return;
      }
      setSheetUrl(result.data.settings.google_sheets_import_url ?? null);
      setEditingSheet(false);
    } catch {
      setFileError("Could not save Google Sheet URL.");
    } finally {
      setBusy(undefined);
      busyRef.current = false;
    }
  }

  async function commitBatches(startBatchIndex = 0) {
    if (busyRef.current || !preview?.operationId || !preview.batchRecords?.length) return;
    busyRef.current = true;
    setBusy("commit");
    onError(null);

    const records = preview.batchRecords;
    const totalBatches = Math.ceil(records.length / BATCH_SIZE);
    let created = startBatchIndex === 0 ? 0 : (batchProgress?.created ?? 0);
    let updated = startBatchIndex === 0 ? 0 : (batchProgress?.updated ?? 0);
    let unchanged = startBatchIndex === 0 ? 0 : (batchProgress?.unchanged ?? 0);
    let failed = startBatchIndex === 0 ? 0 : (batchProgress?.failed ?? 0);
    let processed = startBatchIndex * BATCH_SIZE;

    setBatchProgress({
      total: records.length,
      processed,
      currentBatch: startBatchIndex + 1,
      totalBatches,
      created,
      updated,
      unchanged,
      failed,
      failedBatchIndex: null,
    });

    try {
      for (let i = startBatchIndex; i < totalBatches; i++) {
        const slice = records.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
        const response = await fetch("/api/v1/admin/import/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            operationId: preview.operationId,
            batchIndex: i,
            confirmed: true,
            rows: slice,
          }),
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          failed += slice.length;
          setBatchProgress({
            total: records.length,
            processed,
            currentBatch: i + 1,
            totalBatches,
            created,
            updated,
            unchanged,
            failed,
            failedBatchIndex: i,
          });
          onError(
            result.error?.message ??
              `Batch ${i + 1} of ${totalBatches} failed. Previous batches were saved; retry remaining batches.`,
          );
          return;
        }
        const outcome = result.data as ImportPreview;
        created += outcome.counts.created;
        updated += outcome.counts.updated;
        unchanged += outcome.counts.skipped;
        failed += outcome.counts.invalid;
        processed += slice.length;
        setBatchProgress({
          total: records.length,
          processed,
          currentBatch: Math.min(i + 1, totalBatches),
          totalBatches,
          created,
          updated,
          unchanged,
          failed,
          failedBatchIndex: null,
        });
      }

      setPreview((prev) => (prev ? { ...prev, committed: true } : prev));
      await onCommitted();
    } catch {
      onError("Batch import interrupted. Retry to resume without duplicating saved batches.");
    } finally {
      setBusy(undefined);
      busyRef.current = false;
    }
  }

  const fileStatus = preview?.committed ? "Import saved"
    : busy === "commit" ? "Saving products"
    : busy === "preview" ? "Validating rows"
    : fileError ? "Validation failed"
    : preview && preview.counts.invalid > 0 ? "Validation found invalid rows"
    : preview && preview.counts.created + preview.counts.updated === 0 ? "No changes to import"
    : preview ? "Validated · Ready for review"
    : "File selected";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" aria-expanded={open}
          aria-controls="product-import-panel" onClick={() => setOpen(!open)}>
          Import Products
        </Button>
        <a className="inline-flex min-h-10 items-center rounded-md border border-border px-3 text-sm font-medium"
          href="/api/v1/admin/export/products">Export CSV</a>
        <a className="inline-flex min-h-10 items-center rounded-md border border-border px-3 text-sm font-medium"
          href="/api/v1/admin/export/products?format=xlsx">Export Excel</a>
      </div>
      {open && (
        <section id="product-import-panel" aria-label="Product import" className="space-y-4 rounded-lg border border-border bg-card p-4">
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div>
              <h2 className="text-base font-semibold">Import products</h2>
              <p className="text-xs text-muted-foreground">
                Upload a file or fetch products from your Google Sheet.
              </p>
            </div>
            <a className="ml-auto inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              href="/api/v1/admin/import/template">
              <Download aria-hidden="true" className="size-4 shrink-0" />
              Download Excel Template
            </a>
          </header>

          {/* Source tabs */}
          <div role="tablist" aria-label="Import source" className="flex gap-1 border-b border-border">
            <button
              type="button"
              role="tab"
              aria-selected={source === "file"}
              onClick={() => { setSource("file"); setFileError(undefined); }}
              className={cn(
                "min-h-10 border-b-2 px-3 text-sm font-medium transition",
                source === "file" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              Excel / CSV
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={source === "google_sheets"}
              onClick={() => { setSource("google_sheets"); setFileError(undefined); }}
              className={cn(
                "min-h-10 border-b-2 px-3 text-sm font-medium transition",
                source === "google_sheets" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              Google Sheets
            </button>
          </div>

          {source === "file" ? (
            <>
              <input ref={input} aria-label="Product import file" type="file" accept=".csv,.xlsx" hidden
                disabled={!!busy} onChange={(event) => selectFiles(event.currentTarget.files)} />
              <div
                className={cn("rounded-lg border", file ? "border-border" : "border-dashed border-border",
                  isDragging ? "border-primary bg-primary/5"
                    : !file && "hover:border-muted-foreground hover:bg-muted/50")}
                onDragOver={(event) => {
                  if (!event.dataTransfer.types.includes("Files")) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = busyRef.current ? "none" : "copy";
                  if (!busyRef.current) setIsDragging(true);
                }}
                onDragLeave={(event) => {
                  if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
                    setIsDragging(false);
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDragging(false);
                  selectFiles(event.dataTransfer.files);
                }}
              >
                {file ? (
                  <div className="px-3 sm:px-4">
                    <div className="flex min-w-0 items-center gap-3 py-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-primary">
                        <FileSpreadsheet aria-hidden="true" className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="wrap-anywhere text-sm font-medium">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {file.size >= 1024 ** 2
                            ? `${(file.size / 1024 ** 2).toFixed(1)} MB`
                            : `${file.size > 0 && file.size < 103 ? "<0.1" : (file.size / 1024).toFixed(1)} KB`}
                        </p>
                      </div>
                      <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-md text-muted-foreground"
                        aria-label="Remove file" disabled={!!busy}
                        onClick={() => {
                          resetFile();
                          requestAnimationFrame(() => dropArea.current?.focus());
                        }}>
                        <X aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-border">
                      <Button type="button" variant="ghost" size="sm"
                        className="min-h-11 rounded-md px-2 text-sm normal-case tracking-normal text-primary"
                        disabled={!!busy} onClick={() => input.current?.click()}>
                        Replace file
                      </Button>
                      <p role="status" className="px-2 pb-2 text-sm text-muted-foreground sm:pb-0">{fileStatus}</p>
                    </div>
                  </div>
                ) : (
                  <button ref={dropArea} type="button" onClick={() => input.current?.click()}
                    className="flex w-full cursor-pointer flex-col items-center gap-1 rounded-lg px-4 py-6 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:py-7">
                    <span className="mb-2 grid size-10 place-items-center rounded-md bg-primary/10 text-primary">
                      <CloudUpload aria-hidden="true" className="size-5" />
                    </span>
                    <span className="text-sm font-semibold">Drag and drop your file here</span>
                    <span className="text-sm text-muted-foreground">or <span className="font-medium text-primary">browse files</span> from your device</span>
                    <span className="mt-1 text-xs text-muted-foreground">CSV, XLSX · Up to 5,000 rows (batches of 200)</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3 rounded-lg border border-border bg-background p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                    <FileSpreadsheet aria-hidden="true" className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Product master sheet
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {sheetUrl
                        ? `Configured${lastFetchedAt ? ` · Last fetched ${new Date(lastFetchedAt).toLocaleString()}` : ""}`
                        : "Sheet not configured · Maximum 5,000 rows per import."}
                    </p>
                  </div>
                </div>
                {sheetUrl && !editingSheet ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={sheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Open Google Sheet <ExternalLink className="size-3.5" />
                    </a>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSheetInput(sheetUrl);
                        setEditingSheet(true);
                      }}
                    >
                      Change sheet
                    </Button>
                  </div>
                ) : null}
              </div>

              {!sheetUrl || editingSheet ? (
                <div className="space-y-2 pt-1">
                  <label className="block text-xs font-medium text-foreground">
                    Google Sheets URL
                    <input
                      type="url"
                      value={sheetInput}
                      onChange={(e) => setSheetInput(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      className="mt-1 min-h-10 w-full rounded-md border border-border bg-card px-3 text-sm"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy === "sheet" || !sheetInput.trim()}
                      onClick={saveSheetConfig}
                    >
                      {busy === "sheet" ? "Verifying..." : "Save Google Sheet"}
                    </Button>
                    {editingSheet ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingSheet(false)}
                      >
                        Cancel
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={!!busy}
                      onClick={fetchFromGoogleSheets}
                    >
                      <RefreshCw className={cn("mr-1.5 size-4", busy === "preview" && "animate-spin")} />
                      {busy === "preview" ? "Fetching..." : "Fetch"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!!busy}
                      onClick={copyInventoryForSheet}
                    >
                      {syncCopied ? (
                        <>
                          <Check className="mr-1.5 size-4 text-primary" /> Copied! Paste in cell A1
                        </>
                      ) : (
                        <>
                          <Copy className="mr-1.5 size-4" /> Sync
                        </>
                      )}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <strong>Fetch</strong> pulls Sheet edits into the preview.{" "}
                    <strong>Sync</strong> copies latest inventory and new products to paste into cell A1.
                  </p>
                </div>
              )}
            </div>
          )}

          {fileError && <p role="alert" className="text-sm text-destructive">{fileError}</p>}
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Blank cells keep existing values. Products missing from the sheet are not deleted.
          </p>

          {batchProgress ? (
            <div className="space-y-2 rounded-lg border border-border bg-background p-3 text-sm">
              <div className="flex items-center justify-between text-xs font-medium">
                <span>
                  {batchProgress.processed} of {batchProgress.total} records processed · Batch {batchProgress.currentBatch} of {batchProgress.totalBatches}
                </span>
                <span>{Math.round((batchProgress.processed / batchProgress.total) * 100)}%</span>
              </div>
              <progress
                max={batchProgress.total}
                value={batchProgress.processed}
                className="h-2 w-full"
              />
              <p className="text-xs text-muted-foreground">
                Created {batchProgress.created} · Updated {batchProgress.updated} · Unchanged {batchProgress.unchanged} · Failed {batchProgress.failed}
              </p>
              {batchProgress.failedBatchIndex !== null ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void commitBatches(batchProgress.failedBatchIndex!)}
                >
                  Retry remaining batches
                </Button>
              ) : null}
            </div>
          ) : busy ? (
            <div className="space-y-1 text-sm">
              <progress aria-label={busy === "preview" ? "Validating rows" : "Saving products"} />
            </div>
          ) : null}

          {preview && (
            <>
              <p aria-live="polite" className="text-sm font-medium">
                New {preview.counts.created} · Updated {preview.counts.updated} · Unchanged {preview.counts.skipped} · Invalid {preview.counts.invalid}
              </p>
              {preview.counts.invalid > 0 && (
                <Button type="button" variant="outline" onClick={() => downloadErrors(preview)}>
                  Download Error Report
                </Button>
              )}
              <div className="max-h-96 overflow-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Product import preview</caption>
                  <thead><tr>
                    {["Row", "Product SKU", "Variant SKU", "Name", "Category", "Original price", "Stock quantity", "Image filename", "Result"].map((heading) => (
                      <th key={heading} scope="col" className="p-2">{heading}</th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {preview.rows.slice(0, 200).map((row) => (
                      <tr key={row.rowNumber} className="border-t border-border align-top">
                        <td className="p-2">{row.rowNumber}</td>
                        <td className="p-2">{row.sku}</td>
                        <td className="p-2">{row.variantSku}</td>
                        <td className="p-2">{row.name}</td>
                        <td className="p-2">{row.category}</td>
                        <td className="p-2">{row.originalPrice || "—"}</td>
                        <td className="p-2">{row.stockQuantity || "—"}</td>
                        <td className="p-2">{row.imageFilename}</td>
                        <td className="p-2">
                          {labels[row.action]}
                          {row.errors.length > 0 && <ul className="mt-1 list-disc pl-4 text-destructive">
                            {row.errors.map((message, index) => <li key={index}>{message}</li>)}
                          </ul>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!preview.committed && (
                <Button type="button"
                  disabled={!!busy || !preview.operationId || preview.counts.invalid > 0 || preview.counts.created + preview.counts.updated === 0}
                  onClick={() => dialog.current?.showModal()}>
                  Review and Confirm
                </Button>
              )}
            </>
          )}
          <dialog ref={dialog} aria-labelledby="confirm-product-import"
            className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-border bg-card p-5 text-card-foreground backdrop:bg-overlay/40">
            <h2 id="confirm-product-import" className="text-lg font-semibold">Save product import?</h2>
            <p className="mt-2 text-sm">
              Import will create {preview?.counts.created ?? 0} drafts and update {preview?.counts.updated ?? 0} existing products.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => dialog.current?.close()}>Cancel</Button>
              <Button type="button" onClick={() => {
                dialog.current?.close();
                if (!preview?.operationId || preview.committed ||
                  preview.counts.invalid > 0 || preview.counts.created + preview.counts.updated === 0) {
                  return;
                }
                if (preview.batchRecords?.length) {
                  void commitBatches(0);
                } else if (file) {
                  void process(file, "commit");
                }
              }}>Save Import</Button>
            </div>
          </dialog>
        </section>
      )}
    </div>
  );
}
