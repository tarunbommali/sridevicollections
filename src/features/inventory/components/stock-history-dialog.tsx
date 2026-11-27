"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { InventoryHistoryEntry, InventoryItemSummary } from "@/features/inventory/service";
import { InventoryDialog } from "./inventory-dialog";
import { InventoryItemLabel } from "./inventory-item-label";

const PAGE_SIZE = 20;
const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export function StockHistoryDialog({ item, onClose }: { item: InventoryItemSummary; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ page: number; attempt: number; entries?: InventoryHistoryEntry[] }>();
  const entries = result?.page === page && result.attempt === attempt ? result.entries : undefined;
  const failed = result?.page === page && result.attempt === attempt && !entries;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const query = new URLSearchParams({
          variantId: item.variantId, limit: String(PAGE_SIZE + 1), offset: String(page * PAGE_SIZE),
        });
        const response = await fetch(`/api/v1/admin/inventory/movements?${query}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error("History unavailable");
        if (!controller.signal.aborted) setResult({ page, attempt, entries: data.data.movements });
      } catch {
        if (!controller.signal.aborted) setResult({ page, attempt });
      }
    }
    void load();
    return () => controller.abort();
  }, [item.variantId, page, attempt]);

  return (
    <InventoryDialog title="Stock history" onClose={onClose}>
      <InventoryItemLabel item={item} />
      <p className="mt-2 text-sm text-muted-foreground">{item.variantSku}</p>
      {item.productType === "combo" && <p className="mt-1 text-sm text-muted-foreground">Combo sales show stock changes for each component.</p>}
      {failed ? <div className="mt-3 flex flex-wrap items-center gap-2">
        <p role="alert" className="text-sm text-destructive">Could not load stock history.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => setAttempt(attempt + 1)}>Retry</Button>
      </div> : !entries ? <p className="mt-3 text-sm" role="status">Loading stock history…</p>
        : entries.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">{page === 0 ? "Stock changes will appear here." : "No stock movements on this page."}</p>
        : <ol className="mt-3 divide-y divide-border border-y border-border">
          {entries.slice(0, PAGE_SIZE).map((entry) => (
            <li key={entry.id} className="space-y-1 py-3 text-sm">
              <div className="flex flex-wrap justify-between gap-x-3">
                <strong className="font-medium capitalize">{entry.reason.replaceAll("_", " ")}</strong>
                <time dateTime={entry.created_at} className="text-xs text-muted-foreground">{dateTime.format(new Date(entry.created_at))} IST</time>
              </div>
              <p>{entry.previous_quantity ?? "Stock not set"} → {entry.new_quantity} <span className="text-muted-foreground">({entry.quantity_change > 0 ? "+" : ""}{entry.quantity_change})</span></p>
              {entry.componentSku && <p className="text-xs text-muted-foreground">Component {entry.componentSku}</p>}
              <p className="wrap-anywhere text-xs text-muted-foreground">Adjusted by {entry.adjustedBy ?? entry.performed_by ?? "unavailable"}</p>
              {entry.notes && <p className="wrap-anywhere">{entry.notes}</p>}
            </li>
          ))}
        </ol>}
      {(page > 0 || (entries?.length ?? 0) > PAGE_SIZE) && (
        <nav aria-label="Stock history pages" className="mt-3 flex justify-between gap-2">
          <Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
          <Button type="button" variant="outline" size="sm" disabled={(entries?.length ?? 0) <= PAGE_SIZE} onClick={() => setPage(page + 1)}>Next</Button>
        </nav>
      )}
    </InventoryDialog>
  );
}
