"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader } from "@/components/ui/sheet";
import { requestImageData } from "../product-image-upload";

type Preview = {
  total: number;
  pageSize: number;
  rows: Array<{
    id: string; displayName: string; publicId: string; url: string; target: string; current: string | null;
    delivery: "not_checked" | "available" | "unavailable";
  }>;
};

export function FolderMigrationPreview({ onClose }: { onClose: () => void }) {
  const [page, setPage] = useState(1);
  const [verify, setVerify] = useState(false);
  const [result, setResult] = useState<{ key: string; data?: Preview; error?: string }>();
  const key = `${page}:${verify}`;
  const current = result?.key === key ? result : undefined;
  useEffect(() => {
    const controller = new AbortController();
    void requestImageData<Preview>(`/api/v1/admin/gallery/folder-preview?page=${page}&verify=${verify ? 1 : 0}`,
      "Could not preview Cloudinary folders.", { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setResult({ key, data }); })
      .catch((error: Error) => { if (!controller.signal.aborted) setResult({ key, error: error.message }); });
    return () => controller.abort();
  }, [key, page, verify]);

  function changePage(next: number) {
    setVerify(false);
    setPage(next);
  }

  return <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}
    side="panel" labelledBy="folder-preview-title" closeLabel="Close folder preview">
    <SheetContent className="gap-4">
      <SheetHeader><h3 id="folder-preview-title" className="font-semibold">Folder migration preview</h3></SheetHeader>
      <p className="text-sm text-muted-foreground">Review proposed folders for existing product photos. Public IDs and delivery URLs stay the same.</p>
      {!current && <p role="status" className="text-sm text-muted-foreground">{verify ? "Checking Cloudinary…" : "Loading preview…"}</p>}
      {current?.error && <p role="alert" className="text-sm text-destructive">{current.error}</p>}
      {current?.data?.rows.length === 0 && <p className="text-sm text-muted-foreground">No existing photos need review on this page.</p>}
      {current?.data && current.data.rows.length > 0 && <>
        <Button type="button" size="sm" variant="outline" className="self-start" disabled={verify}
          onClick={() => setVerify(true)}>Check current folders and URLs</Button>
        <ul className="divide-y divide-border rounded-md border border-border">
          {current.data.rows.map((row) => <li key={row.id} className="space-y-1 p-3 text-sm">
            <p className="break-all font-medium">{row.displayName}</p>
            <p className="break-all text-xs text-muted-foreground">{row.publicId}</p>
            <p className="break-all">Current folder · {row.current ?? (verify ? "Unavailable" : "Not checked")}</p>
            <p className="break-all">Proposed folder · {row.target}</p>
            <p className="text-xs text-muted-foreground">Delivery URL · {row.delivery === "not_checked" ? "Not checked" : row.delivery}</p>
          </li>)}
        </ul>
      </>}
      {current?.data && (page > 1 || page * current.data.pageSize < current.data.total) && (
        <nav aria-label="Folder preview pages" className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={page === 1} onClick={() => changePage(page - 1)}>Previous</Button>
          <span className="text-sm text-muted-foreground">Page {page}</span>
          <Button type="button" size="sm" variant="outline" disabled={page * current.data.pageSize >= current.data.total}
            onClick={() => changePage(page + 1)}>Next</Button>
        </nav>
      )}
    </SheetContent>
  </Sheet>;
}
