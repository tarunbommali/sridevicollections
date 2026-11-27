"use client";

import { useRef, useState } from "react";
import { CloudUpload, Download, FileSpreadsheet, Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ImportPreview } from "@/features/imports/columns";
import { cn } from "@/lib/utils";

const labels = {
  create_draft: "New draft",
  update: "Update",
  skipped: "Skipped",
  error: "Invalid",
};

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
}: {
  onCommitted: () => Promise<void>;
  onError: (error: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<ImportPreview>();
  const [busy, setBusy] = useState<"preview" | "commit">();
  const [fileError, setFileError] = useState<string>();
  const [isDragging, setIsDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const dropArea = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(false);

  function resetFile() {
    setFile(undefined);
    setPreview(undefined);
    setFileError(undefined);
    setIsDragging(false);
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

  const fileStatus = preview?.committed ? "Import saved"
    : busy === "commit" ? "Saving products"
    : busy === "preview" ? "Validating file"
    : fileError ? "File could not be validated"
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
          <header className="flex flex-wrap items-center justify-between gap-x-4">
            <h2 className="text-base font-semibold">Import products</h2>
            <a className="ml-auto inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              href="/api/v1/admin/import/template">
              <Download aria-hidden="true" className="size-4 shrink-0" />
              Download Excel Template
            </a>
          </header>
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
                <span className="mt-1 text-xs text-muted-foreground">CSV, XLSX · Up to 500 rows</span>
              </button>
            )}
          </div>
          {fileError && <p role="alert" className="text-sm text-destructive">{fileError}</p>}
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Blank cells keep existing product values unchanged.
          </p>
          {busy && (
            <div className="space-y-1 text-sm">
              <progress aria-label={busy === "preview" ? "Validating rows" : "Saving products"} />
            </div>
          )}
          {preview && (
            <>
              <p aria-live="polite" className="text-sm font-medium">
                New {preview.counts.created} · Updated {preview.counts.updated} · Invalid {preview.counts.invalid} · Skipped {preview.counts.skipped}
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
                    {["Row", "Product SKU", "Variant SKU", "Name", "Category", "Selling price", "Original price", "Stock quantity", "Image filename", "Result"].map((heading) => (
                      <th key={heading} scope="col" className="p-2">{heading}</th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {preview.rows.map((row) => (
                      <tr key={row.rowNumber} className="border-t border-border align-top">
                        <td className="p-2">{row.rowNumber}</td>
                        <td className="p-2">{row.sku}</td>
                        <td className="p-2">{row.variantSku}</td>
                        <td className="p-2">{row.name}</td>
                        <td className="p-2">{row.category}</td>
                        <td className="p-2">{row.sellingPrice || "-"}</td>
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
                if (file && preview?.operationId && !preview.committed &&
                  preview.counts.invalid === 0 && preview.counts.created + preview.counts.updated > 0) {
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
