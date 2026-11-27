"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ImportPreview } from "@/features/imports/columns";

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
  const dialog = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(false);

  async function process(selected: File, mode: "preview" | "commit") {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(mode);
    onError(null);
    if (mode === "preview") {
      setFile(selected);
      setPreview(undefined);
    }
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
        onError(result.error?.message ?? "Could not process the import.");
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
      onError(mode === "commit"
        ? "The save result could not be confirmed. Retry this import to check its result."
        : "Could not preview the file. Try again.");
    } finally {
      setBusy(undefined);
      busyRef.current = false;
    }
  }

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
          <a className="text-sm font-medium text-primary underline"
            href="/api/v1/admin/import/template">Download Excel Template</a>
          <div
            className="space-y-2 rounded-md border border-dashed border-border p-4"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const selected = event.dataTransfer.files[0];
              if (selected) void process(selected, "preview");
            }}
          >
            <label htmlFor="product-import-file" className="block text-sm font-medium">
              Drag and drop a CSV or Excel file, or choose a file
            </label>
            <input id="product-import-file" type="file" accept=".csv,.xlsx" disabled={!!busy}
              onChange={(event) => {
                const selected = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (selected) void process(selected, "preview");
              }} />
            <p className="text-sm text-muted-foreground">Up to 500 rows. Blank cells keep existing values.</p>
            {file && <p className="break-all text-sm">{file.name}</p>}
          </div>
          {busy && (
            <div role="status" className="space-y-1 text-sm">
              <p>{busy === "preview" ? "Validating rows…" : "Saving products…"}</p>
              <progress aria-label={busy === "preview" ? "Validating rows" : "Saving products"} />
            </div>
          )}
          {preview && (
            <>
              <p aria-live="polite" className="text-sm font-medium">
                {preview.committed ? "Import saved. " : ""}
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
                    {["Row", "Product SKU", "Variant SKU", "Name", "Category", "Original price", "Stock quantity", "Image filename", "Result"].map((heading) => (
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
                  disabled={!!busy || preview.counts.invalid > 0 || preview.counts.created + preview.counts.updated === 0}
                  onClick={() => dialog.current?.showModal()}>
                  Review and Confirm
                </Button>
              )}
            </>
          )}
          <dialog ref={dialog} aria-labelledby="confirm-product-import"
            className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-border bg-card p-5 text-card-foreground backdrop:bg-black/40">
            <h2 id="confirm-product-import" className="text-lg font-semibold">Save product import?</h2>
            <p className="mt-2 text-sm">
              Import will create {preview?.counts.created ?? 0} drafts and update {preview?.counts.updated ?? 0} existing products.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => dialog.current?.close()}>Cancel</Button>
              <Button type="button" onClick={() => {
                dialog.current?.close();
                if (file) void process(file, "commit");
              }}>Save Import</Button>
            </div>
          </dialog>
        </section>
      )}
    </div>
  );
}
