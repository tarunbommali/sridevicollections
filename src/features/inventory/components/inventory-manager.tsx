"use client";

import { useDeferredValue, useRef, useState } from "react";
import { Search } from "lucide-react";
import { FilterBottomSheet, FilterChip, FilterOptionList } from "@/components/shared/filter-bottom-sheet";
import { Button } from "@/components/ui/button";
import type { InventoryItemSummary } from "@/features/inventory/service";
import { inventoryInputClass } from "./inventory-dialog";
import { InventoryItemLabel } from "./inventory-item-label";
import { StockAdjustmentDialog } from "./stock-adjustment-dialog";
import { StockHistoryDialog } from "./stock-history-dialog";

const PAGE_SIZE = 25;
const UNASSIGNED_CATEGORY = "unassigned";
const stockOptions = {
  all: "All stock", in: "In stock", low: "Low stock", out: "Out of stock", unknown: "Unknown stock",
};
const stockColors = {
  in: "bg-success/10 text-success-text", low: "bg-warning/10 text-warning",
  out: "bg-destructive/10 text-destructive", unknown: "bg-muted text-muted-foreground",
};
const expiryOptions = { all: "All expiry statuses", expiring_soon: "Expiring soon", expired: "Expired", none: "Not applicable" };
const summary = [["all", "Total product variants"], ["low", "Low stock"], ["out", "Out of stock"], ["unknown", "Unknown stock"]] as const;
type StockFilter = keyof typeof stockOptions;
type ExpiryFilter = keyof typeof expiryOptions;

function getStockStatus(item: InventoryItemSummary): Exclude<StockFilter, "all"> {
  if (item.stockQuantity === null) return "unknown";
  if (item.stockQuantity === 0) return "out";
  return item.isLowStock ? "low" : "in";
}

export function InventoryManager({ initialItems }: { initialItems: InventoryItemSummary[] | null }) {
  const [items, setItems] = useState(initialItems ?? []);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const [category, setCategory] = useState("");
  const [stock, setStock] = useState<StockFilter>("all");
  const [expiry, setExpiry] = useState<ExpiryFilter>("all");
  const [filterSection, setFilterSection] = useState<"category" | "stock" | "expiry">("category");
  const [draftCategory, setDraftCategory] = useState("");
  const [draftStock, setDraftStock] = useState<StockFilter>("all");
  const [draftExpiry, setDraftExpiry] = useState<ExpiryFilter>("all");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<{ item: InventoryItemSummary; type: "adjust" | "history" }>();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(initialItems === null ? "Could not load inventory." : "");
  const [notice, setNotice] = useState("");
  const refreshingRef = useRef(false);
  const workspace = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const categoryNameById = new Map(items.map((item) => [
    item.categoryId || UNASSIGNED_CATEGORY, item.categoryName,
  ]));
  const categoryOptions = [
    { value: "", label: "All categories" },
    ...[...categoryNameById]
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([value, label]) => ({ value, label })),
  ];
  const counts = { all: items.length, in: 0, low: 0, out: 0, unknown: 0 };
  for (const item of items) counts[getStockStatus(item)]++;
  const matching = items.filter((item) =>
    (!deferredQuery || [item.productName, item.productSku, item.variantSku, item.variantName]
      .some((value) => value.toLowerCase().includes(deferredQuery))) &&
    (!category || category === (item.categoryId || UNASSIGNED_CATEGORY)) &&
    (stock === "all" || stock === getStockStatus(item)) &&
    (expiry === "all" || (expiry === "none" ? !item.requiresExpiry : expiry === item.expiryStatus)),
  );
  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = matching.slice(start, start + PAGE_SIZE);
  const isFiltered = !!(query || category || stock !== "all" || expiry !== "all");
  const activeFilterCount = (category ? 1 : 0) + (stock !== "all" ? 1 : 0) + (expiry !== "all" ? 1 : 0);
  const draftFilterCount = (draftCategory ? 1 : 0) + (draftStock !== "all" ? 1 : 0) + (draftExpiry !== "all" ? 1 : 0);
  const adjustmentsAvailable = !refreshing && !error;

  function reset() {
    setQuery("");
    setCategory("");
    setStock("all");
    setExpiry("all");
    setPage(1);
  }

  function open(item: InventoryItemSummary, type: "adjust" | "history", source: HTMLElement | null) {
    if (type === "adjust" && !adjustmentsAvailable) return;
    trigger.current = source;
    setNotice("");
    setModal({ item, type });
  }

  function close() {
    setModal(undefined);
    requestAnimationFrame(() => {
      const target = trigger.current;
      if (target?.isConnected && !target.matches(":disabled")) target.focus();
      else workspace.current?.focus();
    });
  }

  async function refresh() {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/inventory");
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error("Inventory unavailable");
      setItems(data.data.items);
    } catch {
      setError("Could not refresh inventory. Retry to load the latest stock before making adjustments.");
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {summary.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={stock === value}
            aria-label={`${label}, ${initialItems === null && error && items.length === 0 ? "unavailable" : counts[value]}`}
            onClick={() => { setStock(value); setPage(1); }}
            className={`min-w-0 rounded-lg border px-3 py-2.5 text-left hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-primary ${stock === value ? "border-primary/60 bg-primary/5" : "border-border bg-card"}`}>
            <span className="block text-xs font-medium text-muted-foreground">{label}</span>
            <span className="block text-xl font-semibold tabular-nums">{initialItems === null && error && items.length === 0 ? "—" : counts[value]}</span>
          </button>
        ))}
      </div>

      <section aria-labelledby="inventory-items-heading" className="min-w-0 space-y-3">
        <h2 id="inventory-items-heading" ref={workspace} tabIndex={-1} className="sr-only">Inventory items</h2>
        <div className="flex flex-wrap items-end gap-2">
          <label className="relative min-w-0 flex-1 lg:min-w-44">
            <span className="sr-only">Search products by name or SKU</span>
            <Search aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
            <input type="search" placeholder="Search name or SKU" className={`${inventoryInputClass} pl-9`}
              value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
          </label>
          <FilterBottomSheet
            triggerLabel={activeFilterCount ? `Filters (${activeFilterCount})` : "Filters"}
            activeCount={activeFilterCount}
            draftCount={draftFilterCount}
            sections={[
              { id: "category", label: "Category", hasSelection: Boolean(draftCategory) },
              { id: "stock", label: "Stock status", hasSelection: draftStock !== "all" },
              { id: "expiry", label: "Expiry status", hasSelection: draftExpiry !== "all" },
            ]}
            activeSection={filterSection}
            onSectionChange={setFilterSection}
            onOpen={() => {
              setDraftCategory(category);
              setDraftStock(stock);
              setDraftExpiry(expiry);
              setFilterSection("category");
            }}
            onClear={() => {
              setDraftCategory("");
              setDraftStock("all");
              setDraftExpiry("all");
            }}
            onApply={() => {
              setCategory(draftCategory);
              setStock(draftStock);
              setExpiry(draftExpiry);
              setPage(1);
            }}
            hasChanges={() =>
              draftCategory !== category || draftStock !== stock || draftExpiry !== expiry
            }
            triggerClassName="lg:hidden"
            desktopBreakpointQuery="(min-width: 64rem)"
          >
            {filterSection === "category" && (
              <FilterOptionList
                options={categoryOptions}
                selectedValue={draftCategory}
                onSelect={setDraftCategory}
              />
            )}
            {filterSection === "stock" && (
              <FilterOptionList
                options={Object.entries(stockOptions).map(([value, label]) => ({ value, label }))}
                selectedValue={draftStock}
                onSelect={(value) => setDraftStock(value as StockFilter)}
              />
            )}
            {filterSection === "expiry" && (
              <FilterOptionList
                options={Object.entries(expiryOptions).map(([value, label]) => ({ value, label }))}
                selectedValue={draftExpiry}
                onSelect={(value) => setDraftExpiry(value as ExpiryFilter)}
              />
            )}
          </FilterBottomSheet>
          <div id="inventory-filters" className="hidden w-full grid-cols-2 items-end gap-2 lg:flex lg:w-auto">
            <label className="min-w-0 text-xs font-medium">Category
              <select className={`mt-1 max-w-48 ${inventoryInputClass}`} value={category}
                onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
                {categoryOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="min-w-0 text-xs font-medium">Stock status
              <select className={`mt-1 ${inventoryInputClass}`} value={stock}
                onChange={(event) => { setStock(event.target.value as StockFilter); setPage(1); }}>
                {Object.entries(stockOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="min-w-0 text-xs font-medium">Expiry status
              <select className={`mt-1 ${inventoryInputClass}`} value={expiry}
                onChange={(event) => { setExpiry(event.target.value as ExpiryFilter); setPage(1); }}>
                {Object.entries(expiryOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <Button type="button" variant="ghost" className="justify-self-start rounded-md px-2 normal-case tracking-normal text-primary"
              disabled={!isFiltered} onClick={reset}>Reset filters</Button>
          </div>
        </div>

        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 lg:hidden">
            {category && (
              <FilterChip
                label={categoryNameById.get(category) ?? "Category"}
                onRemove={() => { setCategory(""); setPage(1); }}
              />
            )}
            {stock !== "all" && (
              <FilterChip
                label={stockOptions[stock]}
                onRemove={() => { setStock("all"); setPage(1); }}
              />
            )}
            {expiry !== "all" && (
              <FilterChip
                label={expiryOptions[expiry]}
                onRemove={() => { setExpiry("all"); setPage(1); }}
              />
            )}
          </div>
        )}

        <p aria-live="polite" className="text-sm text-muted-foreground">
          {refreshing ? "Refreshing inventory…" : error ? "" : matching.length
            ? `Showing ${start + 1}–${start + visible.length} of ${matching.length} matching items`
            : "0 matching items"}
        </p>
        {notice && <p role="status" className="rounded-md border border-success/35 bg-success/10 px-3 py-2 text-sm text-success-text">{notice}</p>}
        {error && <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void refresh()}>Retry</Button>
        </div>}
        {!visible.length && !error && !refreshing && (
          <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
            {isFiltered ? "No variants match these filters." : "There are no active variants to show."}
          </p>
        )}
        {!!visible.length && (
          <div className="rounded-lg border border-border bg-card">
            <table role="table" aria-label="Product inventory" className="block w-full text-left text-sm xl:table">
              <thead role="rowgroup" className="sr-only border-b border-border bg-muted/50 text-xs text-muted-foreground xl:not-sr-only xl:table-header-group">
                <tr role="row">
                  {["Product", "Category", "SKU", "Available stock", "Stock status", "Expiry date", "Actions"].map((label) => (
                    <th role="columnheader" key={label} scope="col" className="px-2 py-2.5 first:pl-3">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup" className="block divide-y divide-border xl:table-row-group">
                {visible.map((item) => {
                  const status = getStockStatus(item);
                  const action = item.productType === "combo" ? "Record combo sale" : item.stockQuantity === null ? "Set opening stock" : "Adjust stock";
                  return (
                    <tr role="row" key={item.variantId} className={`grid min-w-0 grid-cols-2 items-center gap-x-2 px-3 py-2 hover:bg-muted/30 xl:table-row xl:[&>td]:px-2 xl:[&>td]:py-1.5 xl:[&>td:first-child]:pl-3 ${adjustmentsAvailable ? "cursor-pointer" : ""}`}
                      onClick={(event) => {
                        if (!(event.target instanceof Element) || event.target.closest("button")) return;
                        open(item, "adjust", event.currentTarget.querySelector("button"));
                      }}>
                      <td role="cell" className="col-span-2 min-w-0">
                        <button type="button" className="min-h-11 w-full rounded-md text-left focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default"
                          disabled={!adjustmentsAvailable} onClick={(event) => open(item, "adjust", event.currentTarget)}>
                          <InventoryItemLabel item={item} />
                        </button>
                      </td>
                      <td role="cell" className="min-w-0 wrap-anywhere text-xs text-muted-foreground">{item.categoryName}</td>
                      <td role="cell" className="min-w-0 wrap-anywhere font-mono text-xs text-muted-foreground">{item.variantSku}</td>
                      <td role="cell" className="mt-2 text-sm font-medium tabular-nums xl:mt-0">
                        {item.stockQuantity === null ? "Stock not set" : `${item.stockQuantity} ${item.sellingUnit}${item.stockQuantity === 1 || item.sellingUnit === "dozen" ? "" : "s"}`}
                      </td>
                      <td role="cell" className="mt-2 xl:mt-0">
                        <span className={`inline-block rounded px-2 py-0.5 text-xs ${stockColors[status]}`}>{stockOptions[status]}</span>
                      </td>
                      <td role="cell" className={`col-span-2 mt-1 text-xs text-muted-foreground xl:mt-0 ${!item.requiresExpiry && !item.expiryDate ? "hidden xl:table-cell" : ""}`}>
                        <span className="xl:hidden">Expiry </span>{item.expiryDate ?? (item.requiresExpiry ? "Date not set" : "—")}
                        {item.expiryStatus === "expired" && <span className="ml-1 text-destructive">Expired</span>}
                        {item.expiryStatus === "expiring_soon" && <span className="ml-1 text-warning">Expiring soon</span>}
                      </td>
                      <td role="cell" className="col-span-2 min-w-0">
                        <div className="flex flex-wrap gap-x-2 xl:gap-x-1">
                          <button type="button" disabled={!adjustmentsAvailable} onClick={(event) => open(item, "adjust", event.currentTarget)}
                            className="min-h-11 rounded px-1 text-xs font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50">{action}</button>
                          <button type="button" onClick={(event) => open(item, "history", event.currentTarget)}
                            className="min-h-11 rounded px-1 text-xs text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-primary">View history</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {pageCount > 1 && <nav aria-label="Inventory pages" className="flex flex-wrap items-center justify-between gap-2">
          <Button type="button" variant="outline" className="rounded-lg normal-case tracking-normal" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</Button>
          <span className="text-sm text-muted-foreground">Page {currentPage} of {pageCount}</span>
          <Button type="button" variant="outline" className="rounded-lg normal-case tracking-normal" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next</Button>
        </nav>}
      </section>
      {modal?.type === "adjust" && <StockAdjustmentDialog key={modal.item.variantId} item={modal.item} onClose={close}
        onConflict={() => void refresh()} onSaved={() => { close(); setNotice("Stock updated."); void refresh(); }} />}
      {modal?.type === "history" && <StockHistoryDialog key={modal.item.variantId} item={modal.item} onClose={close} />}
    </div>
  );
}
