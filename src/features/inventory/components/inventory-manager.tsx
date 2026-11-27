"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type {
  InventoryItemSummary,
  StockMovementRow,
} from "@/features/inventory/service";
import type { StockReason } from "@/features/inventory/schemas";

interface InventoryManagerProps {
  initialItems: InventoryItemSummary[];
  initialMovements: StockMovementRow[];
}

export function InventoryManager({
  initialItems,
  initialMovements,
}: InventoryManagerProps) {
  const [items, setItems] = useState<InventoryItemSummary[]>(initialItems);
  const [movements, setMovements] =
    useState<StockMovementRow[]>(initialMovements);
  const [filter, setFilter] = useState<"all" | "low_stock" | "expiring">("all");
  const [selectedVariantId, setSelectedVariantId] = useState(
    initialItems[0]?.variantId ?? "",
  );
  const [reason, setReason] = useState<StockReason>("new_stock");
  const [quantityChange, setQuantityChange] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const visibleItems = items.filter((item) => {
    if (filter === "low_stock") return item.isLowStock;
    if (filter === "expiring") {
      return (
        item.expiryStatus === "expired" ||
        item.expiryStatus === "expiring_soon"
      );
    }
    return true;
  });

  async function handleAdjust(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedVariantId) return;
    setError(null);
    setSubmitting(true);

    const selectedItem = items.find((i) => i.variantId === selectedVariantId);
    const operationId = crypto.randomUUID();

    try {
      const res = await fetch("/api/v1/admin/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operationId,
          variantId: selectedVariantId,
          reason,
          quantityChange: Number(quantityChange),
          notes: notes.trim() || null,
          isComboSale: selectedItem?.productType === "combo",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Stock adjustment failed.");
        return;
      }

      const [invRes, movRes] = await Promise.all([
        fetch("/api/v1/admin/inventory"),
        fetch("/api/v1/admin/inventory/movements"),
      ]);
      const [invJson, movJson] = await Promise.all([
        invRes.json(),
        movRes.json(),
      ]);
      if (invRes.ok && invJson.success) setItems(invJson.data.items);
      if (movRes.ok && movJson.success) setMovements(movJson.data.movements);
      setQuantityChange("");
      setNotes("");
    } catch {
      setError("Network error while adjusting stock.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdjust}
        className="space-y-4 rounded-xl border border-border bg-card p-6"
      >
        <h2 className="text-base font-semibold text-foreground">
          Adjust Stock
        </h2>
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="inv-variant"
              className="block text-sm font-medium text-foreground"
            >
              Product Variant
            </label>
            <select
              id="inv-variant"
              value={selectedVariantId}
              onChange={(e) => setSelectedVariantId(e.target.value)}
              required
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
            >
              {items.map((item) => (
                <option key={item.variantId} value={item.variantId}>
                  {item.productName} — {item.variantName} ({item.variantSku})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="inv-reason"
              className="block text-sm font-medium text-foreground"
            >
              Reason
            </label>
            <select
              id="inv-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as StockReason)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
            >
              <option value="initial_stock">Initial Stock</option>
              <option value="new_stock">New Stock (+)</option>
              <option value="sold">Sold (-)</option>
              <option value="damaged">Damaged (-)</option>
              <option value="lost">Lost (-)</option>
              <option value="expired">Expired (-)</option>
              <option value="correction">Correction (+/-)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="inv-qty"
              className="block text-sm font-medium text-foreground"
            >
              Quantity Change
            </label>
            <input
              id="inv-qty"
              type="number"
              value={quantityChange}
              onChange={(e) => setQuantityChange(e.target.value)}
              required
              placeholder="e.g. 10 or -2"
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1">
            <label
              htmlFor="inv-notes"
              className="block text-sm font-medium text-foreground"
            >
              Notes (optional)
            </label>
            <input
              id="inv-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reason or supplier reference"
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
            />
          </div>
          <Button type="submit" disabled={submitting || items.length === 0}>
            {submitting ? "Applying..." : "Apply Adjustment"}
          </Button>
        </div>
      </form>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={filter === "all" ? "default" : "outline"}
            onClick={() => setFilter("all")}
          >
            All ({items.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={filter === "low_stock" ? "default" : "outline"}
            onClick={() => setFilter("low_stock")}
          >
            Low Stock
          </Button>
          <Button
            type="button"
            size="sm"
            variant={filter === "expiring" ? "default" : "outline"}
            onClick={() => setFilter("expiring")}
          >
            Expiring / Expired
          </Button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Expiry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleItems.map((item) => (
                <tr key={item.variantId}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">
                      {item.productName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.variantName}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {item.variantSku}
                  </td>
                  <td className="px-4 py-3">
                    {item.stockQuantity === null ? (
                      <span className="text-muted-foreground">Unknown</span>
                    ) : (
                      <span
                        className={
                          item.isLowStock
                            ? "font-semibold text-destructive"
                            : "font-medium"
                        }
                      >
                        {item.stockQuantity}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {item.expiryDate ?? "—"}
                    {item.expiryStatus === "expired" ? (
                      <span className="ml-2 rounded-full bg-destructive/10 px-2 py-0.5 text-destructive">
                        Expired
                      </span>
                    ) : item.expiryStatus === "expiring_soon" ? (
                      <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
                        Expiring soon
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          Recent Stock Movements
        </h2>
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">New Qty</th>
                <th className="px-4 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {movements.map((mov) => (
                <tr key={mov.id}>
                  <td className="px-4 py-3 capitalize">
                    {mov.reason.replace("_", " ")}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {mov.quantity_change > 0
                      ? `+${mov.quantity_change}`
                      : mov.quantity_change}
                  </td>
                  <td className="px-4 py-3 font-mono">{mov.new_quantity}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {mov.notes ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
