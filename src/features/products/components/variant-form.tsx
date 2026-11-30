"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { getDisplayDiscount } from "@/features/pricing/engine";
import { sellingUnitSchema } from "@/features/products/schemas";
import type { VariantRow } from "@/features/products/service";

export const variantButtonStyle = "rounded-lg normal-case tracking-normal";

export interface VariantFormValues {
  name: string;
  sellingPrice: number;
  originalPrice: number | null;
  stockQuantity?: number | null;
  sellingUnit: string;
  expiryDate?: string | null;
}

interface VariantFormProps {
  variant: VariantRow | null;
  requiresExpiry: boolean;
  published: boolean;
  isCombo: boolean;
  saving: boolean;
  error: string | null;
  onSave: (values: VariantFormValues) => void;
  onCancel: () => void;
}

const fieldStyle = "block min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm font-normal disabled:opacity-60";
const labelStyle = "grid min-w-0 gap-1.5 text-sm font-medium";

export function VariantForm({ variant, requiresExpiry, published, isCombo, saving, error, onSave, onCancel }: VariantFormProps) {
  const [original, setOriginal] = useState(variant?.original_price?.toString() ?? "");
  const [selling, setSelling] = useState(variant?.selling_price?.toString() ?? "");
  const [validationError, setValidationError] = useState<string | null>(null);
  const originalPrice = original === "" ? null : Number(original);
  const sellingPrice = selling === "" ? null : Number(selling);
  const discount = originalPrice !== null && sellingPrice !== null &&
    Number.isInteger(originalPrice) && Number.isInteger(sellingPrice) &&
    sellingPrice >= 0 && sellingPrice <= originalPrice
    ? getDisplayDiscount(sellingPrice, sellingPrice, originalPrice).percentOff
    : null;
  const stockRequired = published || variant?.stock_quantity != null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (!name) {
      setValidationError("Enter a variant name.");
      return;
    }
    if (sellingPrice === null || !Number.isInteger(sellingPrice) || sellingPrice < 0) {
      setValidationError("Enter a selling price of zero or more in whole rupees.");
      return;
    }
    if (originalPrice !== null && sellingPrice > originalPrice) {
      setValidationError("Selling price cannot exceed original price.");
      return;
    }
    const stock = form.get("stock");
    const stockQuantity = stock ? Number(stock) : null;

    setValidationError(null);
    onSave({
      name,
      sellingPrice,
      originalPrice,
      sellingUnit: String(form.get("unit")),
      ...(!isCombo && (!variant || (stockQuantity !== null && stockQuantity !== variant.stock_quantity))
        ? { stockQuantity }
        : {}),
      ...(requiresExpiry ? { expiryDate: String(form.get("expiry") ?? "") || null } : {}),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex min-h-0 flex-col" aria-busy={saving}>
      <div className="-mx-1 min-h-0 overflow-y-auto overscroll-contain px-1 py-1">
        <fieldset disabled={saving} className="grid min-w-0 gap-3 md:grid-cols-2">
          <label className={labelStyle}>
            Variant name (required)
            <input name="name" className={fieldStyle} defaultValue={variant?.name} required maxLength={80} />
          </label>
          <label className={labelStyle}>
            SKU
            <input className={`${fieldStyle} text-muted-foreground`} value={variant?.sku ?? "Generated on save"} readOnly />
          </label>
          <label className={labelStyle}>
            Original price (₹, optional)
            <input className={fieldStyle} type="number" min={0} step={1} value={original} onChange={(event) => setOriginal(event.target.value)} />
          </label>
          <label className={labelStyle}>
            Selling price (₹, required)
            <input className={fieldStyle} type="number" min={0} step={1} value={selling} onChange={(event) => setSelling(event.target.value)} required />
          </label>
          {discount !== null ? (
            <output className="text-sm text-muted-foreground md:col-span-2">{discount}% discount</output>
          ) : null}
          <label className={labelStyle}>
            {isCombo ? "Stock quantity" : `Stock quantity (${stockRequired ? "required" : "optional"})`}
            <input name="stock" className={fieldStyle} type="number" min={0} step={1} defaultValue={variant?.stock_quantity ?? ""} disabled={isCombo} required={!isCombo && stockRequired} />
            {isCombo || !stockRequired ? (
              <span className="text-xs font-normal text-muted-foreground">{isCombo ? "Calculated from combo components." : "Leave blank if stock is unknown."}</span>
            ) : null}
          </label>
          <label className={labelStyle}>
            Selling unit
            <select name="unit" className={`${fieldStyle} capitalize`} defaultValue={variant?.selling_unit ?? "piece"}>
              {sellingUnitSchema.options.map((unit) => (
                <option key={unit} value={unit}>{unit[0].toUpperCase() + unit.slice(1)}</option>
              ))}
            </select>
          </label>
          {requiresExpiry ? (
            <label className={labelStyle}>
              Expiry date ({published ? "required" : "optional"})
              <input name="expiry" className={fieldStyle} type="date" defaultValue={variant?.expiry_date ?? ""} required={published} />
            </label>
          ) : null}
        </fieldset>
      </div>
      {validationError || error ? <p role="alert" className="mt-2 text-sm text-destructive">{validationError || error}</p> : null}
      <div className="mt-3 grid shrink-0 grid-cols-2 gap-2 md:flex md:justify-end">
        <Button className={variantButtonStyle} type="button" variant="outline" disabled={saving} onClick={onCancel}>Cancel</Button>
        <Button className={variantButtonStyle} type="submit" disabled={saving}>{saving ? "Saving…" : variant ? "Save variant" : "Add variant"}</Button>
      </div>
    </form>
  );
}
