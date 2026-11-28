"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProductWithVariants } from "@/features/products/service";

interface ProductConvertVariantDialogProps {
  sourceProduct: ProductWithVariants;
  onClose: () => void;
  onConverted: (result: { parentId: string; parentSku: string; variantSku: string }) => Promise<void>;
}

export function ProductConvertVariantDialog({
  sourceProduct,
  onClose,
  onConverted,
}: ProductConvertVariantDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const [candidates, setCandidates] = useState<ProductWithVariants[]>([]);
  const [loading, setLoading] = useState(false);
  const [parent, setParent] = useState<ProductWithVariants | null>(null);
  const [variantName, setVariantName] = useState(sourceProduct.name);
  const [attrKey, setAttrKey] = useState("Color");
  const [attrValue, setAttrValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sourceVariant = sourceProduct.variants[0] ?? null;

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ page: "1", pageSize: "15" });
        if (search.trim()) qs.set("search", search.trim());
        const res = await fetch(`/api/v1/admin/products?${qs.toString()}`, {
          signal: controller.signal,
        });
        const json = await res.json();
        if (res.ok && json.success) {
          const filtered = (json.data.products as ProductWithVariants[]).filter(
            (p) => p.id !== sourceProduct.id && p.status !== "archived",
          );
          setCandidates(filtered);
        }
      } catch {
        // Ignore abort errors
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [search, sourceProduct.id]);

  const duplicateNameOnParent = Boolean(
    parent?.variants.some(
      (v) => v.is_active && v.name.trim().toLowerCase() === variantName.trim().toLowerCase(),
    ),
  );

  async function handleConfirmConvert() {
    if (!parent || !variantName.trim() || duplicateNameOnParent || submitting) return;
    setSubmitting(true);
    setError(null);

    const attributes: Record<string, string> = {};
    if (attrKey.trim() && attrValue.trim()) {
      attributes[attrKey.trim()] = attrValue.trim();
    }

    try {
      const res = await fetch(`/api/v1/admin/products/${sourceProduct.id}/convert-variant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parentProductId: parent.id,
          variantName: variantName.trim(),
          attributes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Could not convert draft to variant.");
        return;
      }
      dialogRef.current?.close();
      await onConverted({
        parentId: json.data.parentId,
        parentSku: json.data.parentSku,
        variantSku: json.data.variantSku,
      });
    } catch {
      setError("Could not convert draft to variant. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="convert-variant-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-xl border border-border bg-card p-5 text-card-foreground backdrop:bg-overlay/40"
    >
      <header className="flex items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 id="convert-variant-title" className="text-lg font-semibold">
            Convert draft to variant
          </h2>
          <p className="text-xs text-muted-foreground">
            Add <strong>{sourceProduct.name}</strong> ({sourceProduct.sku}) as a variant of an existing parent product.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close convert dialog"
          disabled={submitting}
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </header>

      <div className="mt-4 space-y-4 text-sm">
        <div className="space-y-2">
          <label htmlFor="convert-parent-search" className="block text-xs font-medium text-foreground">
            Search parent product
          </label>
          <input
            id="convert-parent-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search parent by name or SKU..."
            className="min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
          />
          <div className="admin-table-scroll max-h-40 divide-y divide-border rounded-lg border border-border bg-background">
            {loading ? (
              <p className="p-3 text-xs text-muted-foreground">Searching products...</p>
            ) : candidates.length === 0 ? (
              <p className="p-3 text-xs text-muted-foreground">No matching products found.</p>
            ) : (
              candidates.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setParent(item);
                    setError(null);
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-muted ${
                    parent?.id === item.id ? "bg-primary/10 font-semibold text-primary" : ""
                  }`}
                >
                  <span className="truncate">
                    {item.name} <span className="font-mono text-muted-foreground">({item.sku})</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {item.variants.length} {item.variants.length === 1 ? "variant" : "variants"}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {parent && (
          <div className="space-y-3 rounded-lg border border-border bg-background p-3 text-xs">
            <p className="font-semibold text-foreground">
              Parent: {parent.name} ({parent.sku})
            </p>
            {parent.variants.length > 0 && (
              <p className="text-muted-foreground">
                Existing variants: {parent.variants.map((v) => `${v.name} (${v.sku})`).join(", ")}
              </p>
            )}

            <div className="grid gap-2 sm:grid-cols-3">
              <label className="block space-y-1 sm:col-span-1">
                <span className="font-medium">Variant name *</span>
                <input
                  type="text"
                  value={variantName}
                  onChange={(e) => setVariantName(e.target.value)}
                  className="min-h-9 w-full rounded border border-border bg-card px-2.5 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium">Attribute (optional)</span>
                <input
                  type="text"
                  value={attrKey}
                  onChange={(e) => setAttrKey(e.target.value)}
                  placeholder="Color"
                  className="min-h-9 w-full rounded border border-border bg-card px-2.5 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium">Value (optional)</span>
                <input
                  type="text"
                  value={attrValue}
                  onChange={(e) => setAttrValue(e.target.value)}
                  placeholder="Black"
                  className="min-h-9 w-full rounded border border-border bg-card px-2.5 text-xs"
                />
              </label>
            </div>

            {duplicateNameOnParent && (
              <p className="text-destructive">
                An active variant named &ldquo;{variantName}&rdquo; already exists on {parent.name}.
              </p>
            )}

            <div className="rounded bg-muted p-2.5 text-muted-foreground">
              <p>
                New variant preview: <strong>{variantName.trim() || "—"}</strong> · SKU:{" "}
                <span className="font-mono">{parent.sku}-V...</span> (assigned by server) · Original price:{" "}
                {sourceVariant?.original_price !== null && sourceVariant?.original_price !== undefined
                  ? `₹${sourceVariant.original_price}`
                  : "—"}{" "}
                · Selling price:{" "}
                {sourceVariant?.selling_price !== null && sourceVariant?.selling_price !== undefined
                  ? `₹${sourceVariant.selling_price}`
                  : "—"}{" "}
                · Stock: {sourceVariant?.stock_quantity ?? "Unknown"}
              </p>
              {parent.status === "published" &&
                (sourceVariant?.stock_quantity === null ||
                  sourceVariant?.stock_quantity === undefined ||
                  sourceVariant?.selling_price === null ||
                  sourceVariant?.selling_price === undefined) && (
                  <p className="mt-1 font-medium text-amber-800">
                    Parent is published: because stock or selling price is incomplete, this new variant will be added as inactive until verified in the product editor.
                  </p>
                )}
              <p className="mt-1">
                The source draft ({sourceProduct.sku}) will be archived after conversion.
              </p>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={onClose}
            className="normal-case tracking-normal"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!parent || !variantName.trim() || duplicateNameOnParent || submitting}
            onClick={() => void handleConfirmConvert()}
            className="normal-case tracking-normal"
          >
            {submitting ? "Converting..." : "Convert to variant"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
