"use client";

import { useRef, useState, type FormEvent } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_STOCK_QUANTITY, type StockReason } from "@/features/inventory/schemas";
import type { InventoryItemSummary } from "@/features/inventory/service";
import { InventoryDialog, inventoryInputClass } from "./inventory-dialog";
import { InventoryItemLabel } from "./inventory-item-label";

const removalReasons = [
  ["sold", "Sold"], ["damaged", "Damaged"], ["lost", "Lost"], ["expired", "Expired"],
] as const;
const adjustmentOptions = [["add", "Add stock"], ["remove", "Remove stock"], ["correct", "Correct stock"]] as const;
type AdjustmentType = (typeof adjustmentOptions)[number][0];

export function StockAdjustmentDialog({ item, onClose, onSaved, onConflict }: {
  item: InventoryItemSummary;
  onClose: () => void;
  onSaved: () => void;
  onConflict: () => void;
}) {
  const current = item.stockQuantity;
  const opening = current === null;
  const combo = item.productType === "combo";
  const currentCount = current === null ? "" : String(current);
  const [type, setType] = useState<AdjustmentType>(combo ? "remove" : "correct");
  const [reason, setReason] = useState<StockReason>("sold");
  const [quantity, setQuantity] = useState(combo ? "" : currentCount);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [stale, setStale] = useState(false);
  const inFlight = useRef(false);
  const operationId = useRef<string>(undefined);
  const counted = opening || type === "correct";
  const min = counted ? 0 : 1;
  const amount = Number(quantity);
  const validAmount = quantity.trim() !== "" && Number.isInteger(amount) && amount >= min && amount <= MAX_STOCK_QUANTITY;
  const updated = !validAmount ? null : counted ? amount : current! + (type === "remove" ? -amount : amount);
  const noChange = !opening && updated === current;
  const cannotSave = updated === null || updated < 0 || updated > MAX_STOCK_QUANTITY || noChange || stale;

  function close() {
    if (inFlight.current) return;
    const dirty = (quantity !== "" && quantity !== (counted ? currentCount : "")) || notes.trim() !== "";
    const prompt = uncertain ? "The save result is unknown. Close before checking it?"
      : "Discard this unsaved stock adjustment?";
    if (dirty && !window.confirm(prompt)) return;
    onClose();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || cannotSave) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    const base = { operationId: operationId.current ??= crypto.randomUUID(), variantId: item.variantId, notes: notes.trim() || null };
    const payload = counted
      ? { ...base, mode: "count", expectedQuantity: current, quantity: amount }
      : { ...base, reason: type === "add" ? "new_stock" : reason, quantityChange: type === "add" ? amount : -amount, isComboSale: combo };
    try {
      const response = await fetch("/api/v1/admin/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (response.status >= 500) throw new Error("Save result unavailable");
      setUncertain(false);
      if (!response.ok || !result.success) {
        setError(result.error?.message ?? "Stock adjustment failed.");
        if (response.status === 409) {
          setStale(true);
          onConflict();
        }
        operationId.current = undefined;
        return;
      }
      onSaved();
    } catch {
      setUncertain(true);
      setError("The save result could not be confirmed. Retry to check the same adjustment.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <InventoryDialog title={opening ? "Set opening stock" : combo ? "Record combo sale" : "Adjust stock"}
      onClose={close} busy={busy}>
      <div className="space-y-2 border-b border-border pb-3">
        <InventoryItemLabel item={item} />
        <p className="text-sm text-muted-foreground">{item.variantSku} · Sold by {item.sellingUnit}</p>
        <p className="text-sm font-medium">{opening ? "Stock not set" : `Current stock: ${current}`}</p>
        {combo && <p className="text-sm text-muted-foreground">Combo stock comes from its individual products.</p>}
      </div>
      <form onSubmit={save} className="mt-3 space-y-3">
        <fieldset disabled={busy || uncertain || stale} className="min-w-0 space-y-3">
          {!opening && !combo && (
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Adjustment type</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {adjustmentOptions.map(([value, label]) => (
                  <label key={value} className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-border px-1 text-center text-sm has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:outline-2 has-focus-visible:outline-primary">
                    <input className="sr-only" type="radio" name="adjustment-type" value={value} checked={type === value}
                      onChange={() => {
                        if (value === "correct" || type === "correct") {
                          setQuantity(value === "correct" ? currentCount : "");
                        }
                        setType(value);
                        setError(undefined);
                      }} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div>
            <label htmlFor="inventory-quantity" className="mb-1 block text-sm font-medium">{counted ? "Counted quantity" : "Quantity"}</label>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="icon" aria-label="Decrease quantity"
                disabled={!quantity || amount <= min}
                onClick={() => setQuantity(String(Math.max(min, amount - 1)))}><Minus aria-hidden="true" /></Button>
              <input id="inventory-quantity" className={inventoryInputClass} type="number" inputMode="numeric"
                min={min} max={MAX_STOCK_QUANTITY} step={1} required value={quantity}
                onChange={(event) => setQuantity(event.target.value)} />
              <Button type="button" variant="outline" size="icon" aria-label="Increase quantity"
                disabled={amount >= MAX_STOCK_QUANTITY}
                onClick={() => setQuantity(String(Math.max(min, amount + 1)))}><Plus aria-hidden="true" /></Button>
            </div>
          </div>
          {type === "remove" && !combo && !opening && (
            <label className="block text-sm font-medium">Reason
              <select className={`mt-1 ${inventoryInputClass}`} value={reason}
                onChange={(event) => setReason(event.target.value as StockReason)}>
                {removalReasons.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          )}
          <label className="block text-sm font-medium">Notes (optional)
            <textarea className={`mt-1 min-h-16 py-2 ${inventoryInputClass}`} maxLength={500} value={notes}
              onChange={(event) => setNotes(event.target.value)} />
          </label>
        </fieldset>
        <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm">
          {updated === null ? "Enter a quantity to preview the update."
            : updated < 0 ? "There is not enough stock to remove that quantity."
            : updated > MAX_STOCK_QUANTITY ? "The updated quantity is too large."
            : noChange ? "This count matches the current stock."
            : <>Updated stock <strong className="tabular-nums">{current === null ? "" : `${current} → `}{updated}</strong></>}
        </p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <footer className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
          <Button type="submit" disabled={busy || cannotSave}>{busy ? "Updating stock…" : uncertain ? "Retry update" : "Update stock"}</Button>
        </footer>
      </form>
    </InventoryDialog>
  );
}
