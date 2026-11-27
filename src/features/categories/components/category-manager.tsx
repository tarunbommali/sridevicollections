"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { CategoryRow } from "@/features/categories/service";

interface CategoryManagerProps {
  initialCategories: CategoryRow[];
}

export function CategoryManager({ initialCategories }: CategoryManagerProps) {
  const [categories, setCategories] = useState<CategoryRow[]>(initialCategories);
  const [name, setName] = useState("");
  const [displayOrder, setDisplayOrder] = useState("0");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/v1/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          displayOrder: Number(displayOrder) || 0,
          description: description.trim() || null,
          isActive: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to create category.");
        return;
      }
      setCategories((prev) =>
        [...prev, json.data.category].sort(
          (a, b) => a.display_order - b.display_order,
        ),
      );
      setName("");
      setDisplayOrder("0");
      setDescription("");
    } catch {
      setError("Network error while creating category.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(category: CategoryRow) {
    setError(null);
    const res = await fetch(`/api/v1/admin/categories/${category.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !category.is_active }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to update category.");
      return;
    }
    setCategories((prev) =>
      prev.map((item) =>
        item.id === category.id ? json.data.category : item,
      ),
    );
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-border bg-card p-4 sm:p-6"
      >
        <h2 className="text-base font-semibold text-foreground">
          Add Category
        </h2>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="cat-name"
              className="block text-sm font-medium text-foreground"
            >
              Name
            </label>
            <input
              id="cat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              placeholder="e.g. Jewellery"
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="cat-order"
              className="block text-sm font-medium text-foreground"
            >
              Display Order
            </label>
            <input
              id="cat-order"
              type="number"
              min={0}
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="cat-desc"
              className="block text-sm font-medium text-foreground"
            >
              Description (optional)
            </label>
            <input
              id="cat-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
            />
          </div>
        </div>
        <div className="mt-4">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving..." : "Create Category"}
          </Button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {categories.map((category) => (
              <tr key={category.id}>
                <td className="px-4 py-3 font-mono text-xs">
                  {category.display_order}
                </td>
                <td className="px-4 py-3 font-medium text-foreground">
                  {category.name}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                  {category.slug}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      category.is_active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {category.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggleActive(category)}
                  >
                    {category.is_active ? "Deactivate" : "Activate"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
