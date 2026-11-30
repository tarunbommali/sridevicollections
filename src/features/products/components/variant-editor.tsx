"use client";

import { useId, useRef, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { ProductWithVariants, VariantRow } from "@/features/products/service";
import { VariantForm, variantButtonStyle, type VariantFormValues } from "./variant-form";

type Panel = { type: "add" } | { type: "edit" | "remove"; variant: VariantRow };

interface VariantEditorProps {
  product: ProductWithVariants;
  variants: VariantRow[];
  published: boolean;
  disabled: boolean;
  onSave: (variant: VariantRow) => void;
  onRemove: (id: string) => void;
}

function VariantAction({ action, variant, disabled, onClick }: {
  action: "Edit" | "Remove";
  variant: VariantRow;
  disabled?: boolean;
  onClick: () => void;
}) {
  const Icon = action === "Edit" ? Pencil : Trash2;
  const tooltip = disabled ? "Keep at least one variant" : `${action} variant`;
  return (
    <span className="group relative inline-flex">
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className={`${variantButtonStyle} size-11 lg:size-9 aria-disabled:opacity-50`}
        aria-label={`${action} variant ${variant.name} (${variant.sku})`}
        aria-disabled={disabled || undefined}
        aria-description={disabled ? tooltip : undefined}
        onClick={disabled ? undefined : onClick}
      >
        <Icon aria-hidden="true" />
      </Button>
      <span aria-hidden="true" className="pointer-events-none absolute right-0 bottom-full z-10 hidden w-max rounded-md bg-foreground px-2 py-1 text-xs text-background group-hover:block group-focus-within:block">
        {tooltip}
      </span>
    </span>
  );
}

const headings = ["Variant", "Original price", "Selling price", "Stock", "Actions"];
const cell = "min-w-0 lg:py-2 lg:pr-3";
const mobileLabel = "mb-0.5 block text-xs text-muted-foreground lg:hidden";

export function VariantEditor({ product, variants, published, disabled, onSave, onRemove }: VariantEditorProps) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const removedVariant = useRef(false);
  const variant = panel && "variant" in panel ? panel.variant : null;
  const isRemoving = panel?.type === "remove";
  const title = isRemoving ? "Remove variant" : variant ? "Edit variant" : "Add variant";

  function showPanel(next: Panel | null) {
    if (saving) return;
    setError(null);
    setPanel(next);
  }

  async function mutate(values?: VariantFormValues) {
    if (saving || disabled || !panel || (isRemoving && variants.length <= 1)) return;
    if (values && variants.some((row) =>
      row.id !== variant?.id && row.name.trim().toLowerCase() === values.name.toLowerCase()
    )) {
      setError("An active variant with this name already exists for this product.");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const res = await fetch(
        variant ? `/api/v1/admin/variants/${variant.id}` : `/api/v1/admin/products/${product.id}/variants`,
        {
          method: isRemoving ? "DELETE" : variant ? "PATCH" : "POST",
          ...(values ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...values, ...(!variant && { isDefault: variants.length === 0 }) }),
          } : {}),
        },
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? (isRemoving ? "Failed to remove variant." : "Failed to save variant."));
        return;
      }
      if (isRemoving && variant) {
        removedVariant.current = true;
        onRemove(variant.id);
      } else {
        onSave(json.data.variant);
      }
      setPanel(null);
    } catch {
      setError(isRemoving ? "Could not remove the variant. Try again." : "Could not save the variant. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Variants <span className="font-medium text-muted-foreground">({variants.length})</span></h2>
        <Button ref={addButton} type="button" className={variantButtonStyle} disabled={disabled} onClick={() => showPanel({ type: "add" })}>
          <Plus aria-hidden="true" /> Add variant
        </Button>
      </div>

      {variants.length ? (
        <table role="table" aria-label="Active variants" className="block w-full text-left text-sm lg:table">
          <thead role="rowgroup" className="sr-only border-b border-border text-xs text-muted-foreground lg:not-sr-only lg:table-header-group">
            <tr role="row">
              {headings.map((heading) => (
                <th role="columnheader" scope="col" key={heading} className={`py-2 font-medium ${heading === "Actions" ? "text-right" : "pr-3"}`}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup" className="grid gap-2 lg:table-row-group lg:divide-y lg:divide-border">
            {variants.map((row) => (
              <tr role="row" key={row.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(5.75rem,1fr)] items-center gap-x-2 gap-y-1 rounded-lg border border-border p-3 lg:table-row lg:border-0">
                <td role="cell" className={`${cell} col-span-2 break-words`}>
                  <span className="block font-medium">{row.name}</span>
                  <span className="block font-mono text-xs text-muted-foreground">{row.sku}</span>
                </td>
                <td role="cell" className={`${cell} col-start-1 row-start-2 tabular-nums`}>
                  <span className={mobileLabel} aria-hidden="true">Original price</span>
                  {row.original_price == null ? "Not set" : `₹${row.original_price}`}
                </td>
                <td role="cell" className={`${cell} col-start-2 row-start-2 font-medium tabular-nums`}>
                  <span className={mobileLabel} aria-hidden="true">Selling price</span>
                  {row.selling_price == null ? "Not set" : `₹${row.selling_price}`}
                </td>
                <td role="cell" className={`${cell} col-start-3 row-start-2`}>
                  <span className={mobileLabel} aria-hidden="true">Stock</span>
                  <span className="block">
                    {product.type === "combo" ? "Calculated" : row.stock_quantity == null ? "Unknown" : row.stock_quantity} <span className="text-muted-foreground">/ {row.selling_unit}</span>
                  </span>
                  {product.type !== "combo" && row.stock_quantity != null && row.stock_quantity <= row.low_stock_threshold ? (
                    <span className="block text-xs font-medium text-amber-700 dark:text-amber-300">{row.stock_quantity === 0 ? "Out of stock" : "Low stock"}</span>
                  ) : null}
                </td>
                <td role="cell" className="col-start-3 row-start-1 lg:w-px lg:py-2">
                  <div className="flex justify-end gap-0.5">
                    <VariantAction action="Edit" variant={row} onClick={() => !disabled && showPanel({ type: "edit", variant: row })} />
                    <VariantAction action="Remove" variant={row} disabled={variants.length === 1} onClick={() => !disabled && showPanel({ type: "remove", variant: row })} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="text-sm text-muted-foreground">No active variants.</p>}

      <Sheet
        open={panel !== null}
        onOpenChange={(open) => !open && showPanel(null)}
        onAfterClose={() => {
          if (removedVariant.current) {
            addButton.current?.focus();
            removedVariant.current = false;
          }
        }}
        side="responsive"
        labelledBy={titleId}
        describedBy={isRemoving ? descriptionId : undefined}
        closeLabel={`Close ${title.toLowerCase()}`}
      >
        {panel ? (
          <SheetContent className={isRemoving ? "p-5 sm:p-6" : "overflow-hidden p-5 sm:p-6"}>
            <SheetTitle className="pr-10"><span id={titleId}>{title}</span></SheetTitle>
            {isRemoving && variant ? (
              <div className="mt-3 space-y-4" aria-busy={saving}>
                <p id={descriptionId} className="text-sm text-muted-foreground">Remove {variant.name} ({variant.sku}) from this product? Its inventory history is kept.</p>
                {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
                <div className="grid grid-cols-2 gap-2 md:flex md:justify-end">
                  <Button className={variantButtonStyle} type="button" variant="outline" disabled={saving} onClick={() => showPanel(null)}>Cancel</Button>
                  <Button className={variantButtonStyle} type="button" variant="destructive" disabled={saving || variants.length <= 1} onClick={() => void mutate()}>{saving ? "Removing…" : "Remove variant"}</Button>
                </div>
              </div>
            ) : (
              <VariantForm variant={variant} requiresExpiry={product.requires_expiry} published={published} isCombo={product.type === "combo"} saving={saving} error={error} onSave={mutate} onCancel={() => showPanel(null)} />
            )}
          </SheetContent>
        ) : null}
      </Sheet>
    </section>
  );
}
