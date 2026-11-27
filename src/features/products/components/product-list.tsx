"use client";

import Link from "next/link";
import { useState } from "react";
import { ProductErrorToast } from "./product-error-toast";
import { Button } from "@/components/ui/button";
import { ProductImport } from "./product-import";
import type { CategoryRow } from "@/features/categories/service";
import type { ProductWithVariants } from "@/features/products/service";
import type { ProductStatusAction } from "@/features/products/schemas";

interface ProductListProps {
  initialProducts: ProductWithVariants[];
  categories: CategoryRow[];
  initialGoogleSheet?: { url: string | null; lastFetchedAt: string | null };
}

export function ProductList({
  initialProducts,
  categories,
  initialGoogleSheet,
}: ProductListProps) {
  const [products, setProducts] = useState<ProductWithVariants[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const searchTerm = search.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (categoryFilter && product.category_id !== categoryFilter) return false;
    if (statusFilter !== "all" && product.status !== statusFilter) {
      return false;
    }
    return !searchTerm ||
      product.name.toLowerCase().includes(searchTerm) ||
      product.sku.toLowerCase().includes(searchTerm) ||
      product.variants.some((variant) => variant.sku.toLowerCase().includes(searchTerm));
  });

  async function handleStatusAction(id: string, action: ProductStatusAction) {
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/products/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Status update failed.");
        return;
      }
      setProducts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...json.data.product } : item,
        ),
      );
    } catch {
      setError("Couldn’t confirm the status update. Refresh the list and check before trying again.");
    }
  }

  async function handleBulkAction(action: ProductStatusAction) {
    if (selectedIds.length === 0) return;
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/products/bulk-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: selectedIds, action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Bulk action failed.");
        return;
      }
    } catch {
      setError("Couldn’t confirm the bulk update. Refresh the list and check before trying again.");
      return;
    }
    try {
      await refreshProducts();
    } catch {
      setError("Product statuses were saved. Refresh the page to update the list.");
    }
  }

  async function refreshProducts() {
    const refreshed = await fetch("/api/v1/admin/products");
    const refreshedJson = await refreshed.json();
    if (refreshed.ok && refreshedJson.success) {
      setProducts(refreshedJson.data.products);
      setSelectedIds([]);
      return;
    }
    throw new Error("Could not refresh products.");
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <div className="space-y-4">
      <ProductErrorToast error={error} onDismiss={() => setError(null)} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, product SKU, or variant SKU"
            aria-label="Search products"
            className="min-h-11 min-w-56 flex-1 rounded-lg border border-border bg-card px-3 text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="unpublished">Unpublished</option>
            <option value="archived">Archived</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="min-h-11 max-w-full rounded-lg border border-border bg-card px-3 text-sm"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </div>

        <Link
          href="/admin/products/new"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          New Product
        </Link>
      </div>

      <ProductImport
        onCommitted={refreshProducts}
        onError={setError}
        initialGoogleSheet={initialGoogleSheet}
      />

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-accent/50 px-4 py-2 text-sm">
          <span className="font-medium">{selectedIds.length} selected</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleBulkAction("publish")}
          >
            Publish
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleBulkAction("unpublish")}
          >
            Unpublish
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleBulkAction("archive")}
          >
            Archive
          </Button>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Select</th>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Variants</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  No products found.
                </td>
              </tr>
            ) : (
              filtered.map((product) => (
                <tr key={product.id}>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(product.id)}
                      onChange={() => toggleSelect(product.id)}
                      aria-label={`Select ${product.name}`}
                      className="size-4"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/products/${product.id}/edit`}
                      className="font-medium text-foreground hover:text-primary"
                    >
                      {product.name}
                    </Link>
                    <p className="font-mono text-xs text-muted-foreground">
                      {product.sku}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {categoryMap.get(product.category_id) ?? "Unknown"}
                  </td>
                  <td className="px-4 py-3">{product.variants.filter((variant) => variant.is_active).length}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium capitalize">
                      {product.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {product.status === "published" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleStatusAction(product.id, "unpublish")
                          }
                        >
                          Unpublish
                        </Button>
                      ) : product.status === "archived" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleStatusAction(product.id, "restore")
                          }
                        >
                          Restore
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            handleStatusAction(product.id, "publish")
                          }
                        >
                          Publish
                        </Button>
                      )}
                      {product.status !== "archived" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleStatusAction(product.id, "archive")
                          }
                        >
                          Archive
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
