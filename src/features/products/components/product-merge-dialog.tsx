"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CategoryRow } from "@/features/categories/service";
import type { ProductWithVariants } from "@/features/products/service";

interface ProductMergeDialogProps {
  sourceProduct: ProductWithVariants;
  categories: CategoryRow[];
  onClose: () => void;
  onMerged: (result: { targetId: string; targetSku: string }) => Promise<void>;
}

export function ProductMergeDialog({
  sourceProduct,
  categories,
  onClose,
  onMerged,
}: ProductMergeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const [candidates, setCandidates] = useState<ProductWithVariants[]>([]);
  const [loading, setLoading] = useState(false);
  const [target, setTarget] = useState<ProductWithVariants | null>(null);
  const [targetVariantId, setTargetVariantId] = useState("");

  const [nameChoice, setNameChoice] = useState<"target" | "source">("target");
  const [descChoice, setDescChoice] = useState<"target" | "source">("target");
  const [brandChoice, setBrandChoice] = useState<"target" | "source">("target");
  const [categoryChoice, setCategoryChoice] = useState<"target" | "source">("target");
  const [originalPriceChoice, setOriginalPriceChoice] = useState<"target" | "source">("target");
  const [sellingPriceChoice, setSellingPriceChoice] = useState<"target" | "source">("target");
  const [purchaseCostChoice, setPurchaseCostChoice] = useState<"target" | "source">("target");
  const [includeImages, setIncludeImages] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const sourceVariant = sourceProduct.variants[0] ?? null;
  const targetVariant =
    target?.variants.find((v) => v.id === targetVariantId) ?? target?.variants[0] ?? null;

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

  function selectTarget(product: ProductWithVariants) {
    setTarget(product);
    setTargetVariantId(product.variants[0]?.id ?? "");
    setReviewing(false);
    setError(null);
  }

  async function handleConfirmMerge() {
    if (!target || !targetVariant || submitting) return;
    setSubmitting(true);
    setError(null);

    const chosenOriginalPrice =
      originalPriceChoice === "source"
        ? sourceVariant?.original_price ?? null
        : targetVariant.original_price ?? null;
    const chosenSellingPrice =
      sellingPriceChoice === "source"
        ? sourceVariant?.selling_price ?? null
        : targetVariant.selling_price ?? null;

    if (
      chosenOriginalPrice !== null &&
      chosenSellingPrice !== null &&
      chosenSellingPrice > chosenOriginalPrice
    ) {
      setError("Selected selling price cannot exceed selected original price.");
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch(`/api/v1/admin/products/${sourceProduct.id}/merge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetProductId: target.id,
          targetVariantId: targetVariant.id,
          fields: {
            name: nameChoice === "source" ? sourceProduct.name : target.name,
            description:
              descChoice === "source" ? sourceProduct.description : target.description,
            brand: brandChoice === "source" ? sourceProduct.brand : target.brand,
            categoryId:
              categoryChoice === "source" && sourceProduct.category_id
                ? sourceProduct.category_id
                : target.category_id ?? undefined,
            originalPrice: chosenOriginalPrice,
            sellingPrice: chosenSellingPrice,
            purchaseCost:
              purchaseCostChoice === "source"
                ? sourceVariant?.purchase_cost ?? null
                : targetVariant.purchase_cost ?? null,
          },
          includeSourceImages: includeImages,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Could not merge draft product.");
        return;
      }
      dialogRef.current?.close();
      await onMerged({ targetId: json.data.targetId, targetSku: json.data.targetSku });
    } catch {
      setError("Could not merge draft product. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="merge-product-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-5 text-card-foreground backdrop:bg-overlay/40"
    >
      <header className="flex items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 id="merge-product-title" className="text-lg font-semibold">
            Merge with existing product
          </h2>
          <p className="text-xs text-muted-foreground">
            Combine duplicate draft <strong>{sourceProduct.name}</strong> ({sourceProduct.sku}) into an existing product.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close merge dialog"
          disabled={submitting}
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </header>

      <div className="mt-4 space-y-4 text-sm">
        <div className="space-y-2">
          <label htmlFor="merge-target-search" className="block text-xs font-medium text-foreground">
            Search target product (name, SKU, or variant SKU)
          </label>
          <input
            id="merge-target-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search existing products..."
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
                  onClick={() => selectTarget(item)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-muted ${
                    target?.id === item.id ? "bg-primary/10 font-semibold text-primary" : ""
                  }`}
                >
                  <span className="truncate">
                    {item.name} <span className="font-mono text-muted-foreground">({item.sku})</span>
                  </span>
                  <span className="shrink-0 capitalize text-muted-foreground">{item.status}</span>
                </button>
              ))
            )}
          </div>
        </div>

        {target && targetVariant && (
          <div className="space-y-3 rounded-lg border border-border bg-background p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">
                Target: {target.name} ({target.sku})
              </p>
              {target.variants.length > 1 && (
                <label className="inline-flex items-center gap-2 text-xs">
                  <span>Target variant:</span>
                  <select
                    value={targetVariantId}
                    onChange={(e) => setTargetVariantId(e.target.value)}
                    className="min-h-8 rounded border border-border bg-card px-2 text-xs"
                  >
                    {target.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.sku})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="grid gap-2.5 text-xs sm:grid-cols-2">
              {(
                [
                  {
                    label: "Product name",
                    choice: nameChoice,
                    setChoice: setNameChoice,
                    targetVal: target.name,
                    sourceVal: sourceProduct.name,
                  },
                  {
                    label: "Description",
                    choice: descChoice,
                    setChoice: setDescChoice,
                    targetVal: target.description || "—",
                    sourceVal: sourceProduct.description || "—",
                  },
                  {
                    label: "Brand",
                    choice: brandChoice,
                    setChoice: setBrandChoice,
                    targetVal: target.brand || "—",
                    sourceVal: sourceProduct.brand || "—",
                  },
                  {
                    label: "Category",
                    choice: categoryChoice,
                    setChoice: setCategoryChoice,
                    targetVal: target.category_id ? (categoryMap.get(target.category_id) ?? "Assigned") : "Unassigned",
                    sourceVal: sourceProduct.category_id ? (categoryMap.get(sourceProduct.category_id) ?? "Assigned") : "Unassigned",
                    disableSource: !sourceProduct.category_id,
                  },
                  {
                    label: "Original price",
                    choice: originalPriceChoice,
                    setChoice: setOriginalPriceChoice,
                    targetVal: targetVariant.original_price !== null ? `₹${targetVariant.original_price}` : "—",
                    sourceVal: sourceVariant?.original_price !== null && sourceVariant?.original_price !== undefined ? `₹${sourceVariant.original_price}` : "—",
                  },
                  {
                    label: "Selling price",
                    choice: sellingPriceChoice,
                    setChoice: setSellingPriceChoice,
                    targetVal: targetVariant.selling_price !== null ? `₹${targetVariant.selling_price}` : "—",
                    sourceVal: sourceVariant?.selling_price !== null && sourceVariant?.selling_price !== undefined ? `₹${sourceVariant.selling_price}` : "—",
                  },
                  {
                    label: "Purchase cost",
                    choice: purchaseCostChoice,
                    setChoice: setPurchaseCostChoice,
                    targetVal: targetVariant.purchase_cost !== null ? `₹${targetVariant.purchase_cost}` : "—",
                    sourceVal: sourceVariant?.purchase_cost !== null && sourceVariant?.purchase_cost !== undefined ? `₹${sourceVariant.purchase_cost}` : "—",
                  },
                ] as const
              ).map((field) => (
                <div key={field.label} className="space-y-1 rounded border border-border bg-card p-2">
                  <p className="font-medium text-foreground">{field.label}</p>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      name={`merge-${field.label}`}
                      checked={field.choice === "target"}
                      onChange={() => field.setChoice("target")}
                    />
                    <span className="truncate">Existing: {field.targetVal}</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      name={`merge-${field.label}`}
                      disabled={"disableSource" in field && Boolean(field.disableSource)}
                      checked={field.choice === "source"}
                      onChange={() => field.setChoice("source")}
                    />
                    <span className="truncate">Imported: {field.sourceVal}</span>
                  </label>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={includeImages}
                onChange={(e) => setIncludeImages(e.target.checked)}
              />
              <span>Copy source product images to target (up to 4 total images)</span>
            </label>

            <p className="rounded bg-muted px-2.5 py-2 text-xs text-muted-foreground">
              Stock handling: Existing target stock (<strong>{targetVariant.stock_quantity ?? "Unknown"}</strong>) is preserved and never summed automatically. The source draft ({sourceProduct.sku}) will be archived.
            </p>
          </div>
        )}

        {reviewing && target && targetVariant && (
          <div className="space-y-1.5 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
            <p className="font-semibold text-foreground">Review merge summary</p>
            <p className="text-muted-foreground">
              Resulting product: <strong>{nameChoice === "source" ? sourceProduct.name : target.name}</strong> ({target.sku} · Variant {targetVariant.sku})
            </p>
            <p className="text-muted-foreground">
              Target stock remains <strong>{targetVariant.stock_quantity ?? "Unknown"}</strong>. Source draft ({sourceProduct.sku}) will be archived.
              {target.status === "published" ? " Note: Target is published — changes will appear on the storefront immediately." : ""}
            </p>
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
            onClick={() => (reviewing ? setReviewing(false) : onClose())}
            className="normal-case tracking-normal"
          >
            {reviewing ? "Back" : "Cancel"}
          </Button>
          {reviewing ? (
            <Button
              type="button"
              disabled={!target || !targetVariant || submitting}
              onClick={() => void handleConfirmMerge()}
              className="normal-case tracking-normal"
            >
              {submitting ? "Merging..." : "Confirm merge"}
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!target || !targetVariant}
              onClick={() => setReviewing(true)}
              className="normal-case tracking-normal"
            >
              Review merge
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
