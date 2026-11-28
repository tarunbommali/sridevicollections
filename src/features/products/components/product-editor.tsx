"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ProductErrorToast } from "./product-error-toast";
import { ImageUploader } from "@/features/images/components/image-uploader";
import type { CategoryRow } from "@/features/categories/service";
import type { ProductImageRow } from "@/features/images/service";
import type {
  ProductWithVariants,
  VariantRow,
} from "@/features/products/service";
import type { ProductStatusAction } from "@/features/products/schemas";

interface ProductEditorProps {
  categories: CategoryRow[];
  initialProduct?: ProductWithVariants;
  initialImages?: ProductImageRow[];
}

export function ProductEditor({
  categories,
  initialProduct,
  initialImages = [],
}: ProductEditorProps) {
  const router = useRouter();
  const isEditing = Boolean(initialProduct);

  const [name, setName] = useState(initialProduct?.name ?? "");
  const [categoryId, setCategoryId] = useState(
    initialProduct ? (initialProduct.category_id ?? "") : (categories[0]?.id ?? ""),
  );
  const [brand, setBrand] = useState(initialProduct?.brand ?? "");
  const [description, setDescription] = useState(
    initialProduct?.description ?? "",
  );
  const [requiresExpiry, setRequiresExpiry] = useState(
    initialProduct?.requires_expiry ?? false,
  );
  const [isFeatured, setIsFeatured] = useState(
    initialProduct?.is_featured ?? false,
  );

  // Initial default variant fields (used on creation)
  const [variantName, setVariantName] = useState(isEditing ? "" : "Standard");
  const [sellingPrice, setSellingPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [stockQuantity, setStockQuantity] = useState("");
  const [sellingUnit, setSellingUnit] = useState("piece");

  // Variant list & add-variant form (used on edit)
  const [variants, setVariants] = useState<VariantRow[]>(
    initialProduct?.variants ?? [],
  );
  const [editingVariant, setEditingVariant] = useState<VariantRow | null>(null);
  const [removingVariant, setRemovingVariant] = useState<VariantRow | null>(null);
  const [expiryDate, setExpiryDate] = useState("");
  const [status, setStatus] = useState(initialProduct?.status ?? "draft");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSaveProduct(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    try {
      if (isEditing && initialProduct) {
        const res = await fetch(`/api/v1/admin/products/${initialProduct.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            categoryId,
            brand: brand.trim() || null,
            description: description.trim() || null,
            requiresExpiry,
            isFeatured,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json.error?.message ?? "Failed to update product.");
          return;
        }
        router.refresh();
      } else {
        const res = await fetch("/api/v1/admin/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            categoryId,
            brand: brand.trim() || null,
            description: description.trim() || null,
            requiresExpiry,
            isFeatured,
            defaultVariant: {
              name: variantName || "Standard",
              sellingPrice: Number(sellingPrice) || 0,
              originalPrice: mrp === "" ? null : Number(mrp),
              stockQuantity:
                stockQuantity.trim() === "" ? null : Number(stockQuantity),
              sellingUnit,
              isDefault: true,
              isActive: true,
            },
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json.error?.message ?? "Failed to create product.");
          return;
        }
        router.push(`/admin/products/${json.data.product.id}/edit`);
      }
    } catch {
      setError("Network error while saving product.");
    } finally {
      setSaving(false);
    }
  }

  function editVariant(variant: VariantRow | null) {
    setEditingVariant(variant);
    setVariantName(variant?.name ?? "");
    setSellingPrice(variant?.selling_price?.toString() ?? "");
    setMrp(variant?.original_price?.toString() ?? "");
    setStockQuantity(variant?.stock_quantity?.toString() ?? "");
    setSellingUnit(variant?.selling_unit ?? "piece");
    setExpiryDate(variant?.expiry_date ?? "");
  }

  async function handleSaveVariant(event: React.FormEvent) {
    event.preventDefault();
    if (!initialProduct || saving) return;
    const normalizedName = variantName.trim().toLowerCase();
    if (variants.some((variant) =>
      variant.is_active && variant.id !== editingVariant?.id &&
      variant.name.trim().toLowerCase() === normalizedName
    )) {
      setError("An active variant with this name already exists for this product.");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const url = editingVariant
        ? `/api/v1/admin/variants/${editingVariant.id}`
        : `/api/v1/admin/products/${initialProduct.id}/variants`;
      const res = await fetch(url, {
        method: editingVariant ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: variantName,
          sellingPrice: sellingPrice === "" ? null : Number(sellingPrice),
          originalPrice: mrp === "" ? null : Number(mrp),
          ...(!editingVariant || (stockQuantity !== "" &&
            Number(stockQuantity) !== editingVariant.stock_quantity) ? {
            stockQuantity: stockQuantity === "" ? null : Number(stockQuantity),
          } : {}),
          sellingUnit,
          expiryDate: expiryDate || null,
          ...(!editingVariant && { isDefault: !variants.some((variant) => variant.is_active) }),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to save variant.");
        return;
      }
      const saved: VariantRow = json.data.variant;
      setVariants((prev) => editingVariant
        ? prev.map((variant) => variant.id === saved.id ? saved : variant)
        : [...prev, saved]);
      editVariant(null);
      router.refresh();
    } catch {
      setError("Could not save the variant. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveVariant() {
    if (!removingVariant || saving) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/variants/${removingVariant.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to remove variant.");
        return;
      }
      setVariants((prev) => prev.filter((variant) => variant.id !== removingVariant.id));
      if (editingVariant?.id === removingVariant.id) editVariant(null);
      router.refresh();
    } catch {
      setError("Could not remove the variant. Try again.");
    } finally {
      setRemovingVariant(null);
      setSaving(false);
    }
  }

  async function handleStatusAction(action: ProductStatusAction) {
    if (!initialProduct || saving) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(
        `/api/v1/admin/products/${initialProduct.id}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to update status.");
        return;
      }
      setStatus(json.data.product.status);
      router.refresh();
    } catch {
      setError("Could not update product status. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <ProductErrorToast error={error} onDismiss={() => setError(null)} />

      {isEditing ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
          <div className="text-sm" role="status">
            Current status:{" "}
            <span className="font-semibold capitalize">{status}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {status !== "published" && status !== "archived" ? (
              <Button
                type="button"
                disabled={saving}
                onClick={() => handleStatusAction("publish")}
              >
                Publish
              </Button>
            ) : null}
            {status === "published" ? (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => handleStatusAction("unpublish")}
              >
                Unpublish
              </Button>
            ) : null}
            {status === "archived" ? (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => handleStatusAction("restore")}
              >
                Restore to Draft
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => handleStatusAction("archive")}
              >
                Archive
              </Button>
            )}
          </div>
        </div>
      ) : null}

      {isEditing && initialProduct && status === "draft" ? (
        (() => {
          const activeVariants = variants.filter((v) => v.is_active);
          const checks = [
            { label: "Product name", ok: name.trim().length >= 2 },
            { label: "Description", ok: description.trim().length > 0 },
            {
              label: "Pricing & default variant",
              ok: activeVariants.some((v) => v.selling_price !== null),
            },
            {
              label: "Stock verified",
              ok:
                initialProduct.type === "combo" ||
                (activeVariants.length > 0 && activeVariants.every((v) => v.stock_quantity !== null)),
            },
            { label: "Assign category", ok: Boolean(categoryId) },
            { label: "Upload product image", ok: initialImages.length > 0 },
          ];
          const doneCount = checks.filter((c) => c.ok).length;
          return (
            <section
              aria-label="Draft product readiness"
              className="rounded-xl border border-border bg-card p-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-foreground">Ready to publish</h2>
                <span className="text-xs font-medium text-muted-foreground">
                  {doneCount} of {checks.length} requirements completed
                </span>
              </div>
              <ul className="mt-2.5 grid gap-1.5 text-xs sm:grid-cols-3">
                {checks.map((item) => (
                  <li
                    key={item.label}
                    className={item.ok ? "font-medium text-emerald-700" : "text-muted-foreground"}
                  >
                    {item.ok ? "✓" : "○"} {item.label}
                  </li>
                ))}
              </ul>
            </section>
          );
        })()
      ) : null}

      <form
        onSubmit={handleSaveProduct}
        className="space-y-4 rounded-xl border border-border bg-card p-6"
      >
        <h2 className="text-base font-semibold text-foreground">
          Product Details
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prod-name"
              className="block text-sm font-medium text-foreground"
            >
              Product Name
            </label>
            <input
              id="prod-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="prod-cat"
              className="block text-sm font-medium text-foreground"
            >
              Category
            </label>
            <select
              id="prod-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required={!isEditing}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            >
              {isEditing && !categoryId && (
                <option value="">Unassigned (select category before publishing)</option>
              )}
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="prod-brand"
              className="block text-sm font-medium text-foreground"
            >
              Brand (optional)
            </label>
            <input
              id="prod-brand"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            />
          </div>

          <div className="flex items-center gap-6 pt-6">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="size-4"
              />
              Featured
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={requiresExpiry}
                onChange={(e) => setRequiresExpiry(e.target.checked)}
                className="size-4"
              />
              Requires expiry date
            </label>
          </div>
        </div>

        <div>
          <label
            htmlFor="prod-desc"
            className="block text-sm font-medium text-foreground"
          >
            Description
          </label>
          <textarea
            id="prod-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-card p-3 text-sm"
          />
        </div>

        {!isEditing ? (
          <div className="border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-foreground">
              Default Variant
            </h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="block text-xs font-medium">Variant Name</label>
                <input
                  value={variantName}
                  onChange={(e) => setVariantName(e.target.value)}
                  required
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="default-variant-price" className="block text-xs font-medium">
                  Selling price (₹)
                </label>
                <input
                  id="default-variant-price"
                  type="number"
                  min={0}
                  step={1}
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  required
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="default-variant-mrp" className="block text-xs font-medium">Original price (₹, optional)</label>
                <input id="default-variant-mrp" type="number" min={0} step={1}
                  value={mrp} onChange={(event) => setMrp(event.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium">
                  Stock (blank = unknown)
                </label>
                <input
                  type="number"
                  min={0}
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  placeholder="Unknown"
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Unit</label>
                <select
                  value={sellingUnit}
                  onChange={(e) => setSellingUnit(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                >
                  <option value="piece">Piece</option>
                  <option value="pair">Pair</option>
                  <option value="pack">Pack</option>
                  <option value="dozen">Dozen</option>
                  <option value="set">Set</option>
                  <option value="combo">Combo</option>
                </select>
              </div>
            </div>
          </div>
        ) : null}

        <Button type="submit" disabled={saving}>
          {saving
            ? "Saving..."
            : isEditing
              ? "Save Product"
              : "Create Draft Product"}
        </Button>
      </form>

      {isEditing && initialProduct ? (
        <ImageUploader
          productId={initialProduct.id}
          initialImages={initialImages}
        />
      ) : null}

      {isEditing ? (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold text-foreground">Variants</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">SKU</th>
                  <th className="py-2 pr-4">MRP</th>
                  <th className="py-2 pr-4">Selling price</th>
                  <th className="py-2 pr-4">Stock</th>
                  <th className="py-2 pr-4">Unit</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {variants.filter((variant) => variant.is_active).map((variant) => (
                  <tr key={variant.id}>
                    <td className="py-2 pr-4 font-medium">{variant.name}</td>
                    <td className="py-2 pr-4 font-mono text-xs">
                      {variant.sku}
                    </td>
                    <td className="py-2 pr-4">
                      {variant.original_price == null ? "—" : `₹${variant.original_price}`}
                    </td>
                    <td className="py-2 pr-4">
                      {variant.selling_price === null ? "Unknown" : `₹${variant.selling_price}`}
                    </td>
                    <td className="py-2 pr-4">
                      {variant.stock_quantity === null
                        ? "Unknown"
                        : variant.stock_quantity}
                    </td>
                    <td className="py-2 pr-4 capitalize">
                      {variant.selling_unit}
                    </td>
                    <td className="py-2">
                      <div className="flex gap-2">
                        <Button type="button" size="sm" variant="outline" disabled={saving}
                          aria-label={`Edit variant ${variant.name} (${variant.sku})`}
                          onClick={() => editVariant(variant)}>Edit</Button>
                        <Button type="button" size="sm" variant="outline" disabled={saving}
                          aria-label={`Remove variant ${variant.name} (${variant.sku})`}
                          onClick={() => setRemovingVariant(variant)}>Remove</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleSaveVariant}
            className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
          >
            <input
              value={variantName}
              onChange={(e) => setVariantName(e.target.value)}
              placeholder="Variant name"
              aria-label="Variant name"
              required
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
            />
            <input
              type="number"
              min={0}
              step={1}
              value={mrp}
              onChange={(event) => setMrp(event.target.value)}
              placeholder="Original price (₹, optional)"
              aria-label="Variant original price"
              className="min-h-11 min-w-0 rounded-lg border border-border bg-card px-3 text-sm"
            />
            <input
              type="number"
              min={0}
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              placeholder="Selling price (₹)"
              aria-label="Variant selling price"
              required={!editingVariant}
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
            />
            <input
              type="number"
              min={0}
              value={stockQuantity}
              onChange={(e) => setStockQuantity(e.target.value)}
              placeholder="Stock quantity"
              aria-label="Variant stock quantity"
              disabled={initialProduct?.type === "combo"}
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
            />
            <select
              value={sellingUnit}
              aria-label="Selling unit"
              onChange={(e) => setSellingUnit(e.target.value)}
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
            >
              <option value="piece">Piece</option>
              <option value="pair">Pair</option>
              <option value="pack">Pack</option>
              <option value="dozen">Dozen</option>
              <option value="set">Set</option>
              <option value="combo">Combo</option>
            </select>
            <input type="date" value={expiryDate} aria-label="Variant expiry date"
              onChange={(event) => setExpiryDate(event.target.value)}
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm" />
            <div className="flex flex-wrap gap-2 sm:col-span-full">
              <Button type="submit" disabled={saving}>{editingVariant ? "Save Variant" : "Add Variant"}</Button>
              {editingVariant && <Button type="button" variant="outline" disabled={saving}
                onClick={() => editVariant(null)}>Cancel edit</Button>}
            </div>
          </form>
          {removingVariant && (
            <div role="group" aria-label="Confirm variant removal" className="space-y-3 rounded-lg border border-border p-4">
              <p className="text-sm">Remove {removingVariant.name} ({removingVariant.sku}) from this product? Its inventory history is kept.</p>
              <div className="flex gap-2">
                <Button type="button" variant="outline" disabled={saving} onClick={() => setRemovingVariant(null)}>Cancel</Button>
                <Button type="button" disabled={saving} onClick={handleRemoveVariant}>Confirm removal</Button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
