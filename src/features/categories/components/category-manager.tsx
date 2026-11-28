"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { categoryThumbnailUrlSchema } from "@/features/categories/schemas";
import type { CategoryRow } from "@/features/categories/service";
import { compressImageForUpload, MAX_RAW_UPLOAD_BYTES } from "@/features/images/client-compress";
import { CatalogueImage } from "@/features/storefront/components/catalogue-image";

interface CategoryManagerProps {
  initialCategories: CategoryRow[];
}

export function CategoryManager({ initialCategories }: CategoryManagerProps) {
  const [categories, setCategories] = useState<CategoryRow[]>(initialCategories);
  const [name, setName] = useState("");
  const [displayOrder, setDisplayOrder] = useState("0");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [selectedThumbnail, setSelectedThumbnail] = useState<{ file: File; preview: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mobileFormOpen, setMobileFormOpen] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const editingCategory = categories.find((category) => category.id === editingId);
  const customThumbnail = thumbnailUrl.trim();
  const urlPreview = customThumbnail === editingCategory?.image_url || categoryThumbnailUrlSchema.safeParse(customThumbnail).success
    ? customThumbnail
    : undefined;
  const thumbnail = selectedThumbnail?.preview ?? urlPreview;

  useEffect(() => {
    if (selectedThumbnail) return () => URL.revokeObjectURL(selectedThumbnail.preview);
  }, [selectedThumbnail]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setDisplayOrder("0");
    setDescription("");
    setThumbnailUrl("");
    setSelectedThumbnail(null);
    setMobileFormOpen(false);
    setError(null);
  }

  function handleEdit(category: CategoryRow) {
    setEditingId(category.id);
    setName(category.name);
    setDisplayOrder(String(category.display_order));
    setDescription(category.description ?? "");
    setThumbnailUrl(category.image_url ?? "");
    setSelectedThumbnail(null);
    setMobileFormOpen(true);
    setError(null);
    nameInput.current?.focus();
  }

  function selectThumbnail(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPEG, PNG, or WebP thumbnail.");
      return;
    }
    if (!file.size || file.size > MAX_RAW_UPLOAD_BYTES) {
      setError("Choose an image file up to 20 MB.");
      return;
    }
    setError(null);
    setSelectedThumbnail({ file, preview: URL.createObjectURL(file) });
  }

  async function saveCategory(payload: Record<string, unknown>, categoryId?: string, file?: File) {
    setError(null);
    setSubmitting(true);
    const failure = categoryId ? "Failed to update category." : "Failed to create category.";

    try {
      let body: string | FormData = JSON.stringify(payload);
      if (file) {
        const { blob, mimeType } = await compressImageForUpload(file);
        const form = new FormData();
        form.set("fields", body);
        form.set("thumbnail", blob, `thumbnail.${mimeType.split("/")[1]}`);
        body = form;
      }
      const res = await fetch(categoryId ? `/api/v1/admin/categories/${categoryId}` : "/api/v1/admin/categories", {
        method: categoryId ? "PATCH" : "POST",
        headers: file ? undefined : { "Content-Type": "application/json" },
        body,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? failure);
        return false;
      }
      const saved: CategoryRow = json.data.category;
      setCategories((prev) => [...prev.filter((item) => item.id !== saved.id), saved]
        .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name)));
      return true;
    } catch (error) {
      setError(file && error instanceof Error ? error.message : failure);
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const imageUrl = customThumbnail || null;
    const thumbnailChanged = !selectedThumbnail && editingCategory && imageUrl !== editingCategory.image_url;
    if (thumbnailChanged && imageUrl && !categoryThumbnailUrlSchema.safeParse(imageUrl).success) {
      setError("Enter a public Cloudinary image URL.");
      return;
    }
    const saved = await saveCategory({
      name,
      displayOrder: Number(displayOrder),
      description: description.trim() || null,
      ...(thumbnailChanged ? { imageUrl } : {}),
    }, editingCategory?.id, selectedThumbnail?.file);
    if (saved) resetForm();
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex items-center justify-between gap-2 md:hidden">
        <h2 className="text-base font-semibold text-foreground">All categories</h2>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            if (mobileFormOpen && editingCategory) resetForm();
            else setMobileFormOpen((prev) => !prev);
          }}
          className="rounded-lg normal-case tracking-normal"
        >
          <Plus aria-hidden="true" className="size-4" />
          <span>{mobileFormOpen ? "Close" : "Add category"}</span>
        </Button>
      </div>

      <form
        onSubmit={handleSubmit}
        aria-busy={submitting}
        className={`${mobileFormOpen || editingCategory ? "block" : "hidden md:block"} rounded-xl border border-border bg-card p-4 sm:p-6`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">
            {editingCategory ? "Edit Category" : "Add Category"}
          </h2>
          {editingCategory ? (
            <span className="font-mono text-xs text-muted-foreground">
              /{editingCategory.slug}
            </span>
          ) : null}
        </div>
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
              ref={nameInput}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={80}
              placeholder="e.g. Jewellery"
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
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
              max={9999}
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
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
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            />
          </div>
        </div>
        {editingCategory ? (
          <div className="mt-4 flex items-start gap-3">
            <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-secondary text-muted-foreground">
              {thumbnail ? (
                <CatalogueImage key={thumbnail} src={thumbnail} alt="Category thumbnail preview" className="absolute inset-0 size-full object-cover object-center" fallback="Image unavailable" />
              ) : <ImageIcon className="size-6" role="img" aria-label="Default category thumbnail" />}
            </div>
            <div className="min-w-0 flex-1">
              <label className="inline-flex max-w-full">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={submitting}
                  aria-describedby="cat-thumbnail-file-help"
                  onChange={selectThumbnail}
                  className="peer sr-only"
                />
                <span className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
                  Upload category thumbnail
                </span>
              </label>
              <p id="cat-thumbnail-file-help" className="mt-1 break-all text-xs text-muted-foreground">
                {selectedThumbnail ? `${selectedThumbnail.file.name} · Ready to upload on save` : "JPEG, PNG, or WebP up to 20 MB."}
              </p>
              <label htmlFor="cat-thumbnail" className="mt-3 block text-sm font-medium text-foreground">
                Category thumbnail URL (optional)
              </label>
              <input
                id="cat-thumbnail"
                type="text"
                inputMode="url"
                value={thumbnailUrl}
                maxLength={2048}
                disabled={submitting}
                onChange={(event) => {
                  setSelectedThumbnail(null);
                  setThumbnailUrl(event.target.value);
                }}
                placeholder="Default thumbnail"
                aria-describedby="cat-thumbnail-help"
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
              />
              <p id="cat-thumbnail-help" className="mt-1 text-xs text-muted-foreground">
                You can also paste a public Cloudinary image URL.
              </p>
              {customThumbnail || selectedThumbnail ? (
                <Button type="button" variant="outline" size="sm" className="mt-2" disabled={submitting} onClick={() => {
                  setSelectedThumbnail(null);
                  setThumbnailUrl("");
                }}>
                  Use default thumbnail
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="submit" disabled={submitting} className="rounded-lg normal-case tracking-normal">
            {submitting ? "Saving…" : editingCategory ? "Save Changes" : "Create Category"}
          </Button>
          {editingCategory ? <Button type="button" variant="outline" className="rounded-lg normal-case tracking-normal" disabled={submitting} onClick={resetForm}>Cancel</Button> : null}
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-border bg-card md:overflow-x-auto">
        <table className="block w-full text-left text-sm md:table">
          <thead className="sr-only border-b border-border bg-muted/50 text-xs text-muted-foreground md:not-sr-only md:table-header-group">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-border md:table-row-group">
            {categories.map((category) => {
              const rowThumbnail = category.image_url;
              return (
              <tr key={category.id} className="flex items-center justify-between gap-2.5 px-3 py-2.5 md:table-row md:px-0 md:py-0">
                <td className="hidden font-mono text-xs md:table-cell md:px-4 md:py-3">
                  {category.display_order}
                </td>
                <td className="min-w-0 flex-1 font-medium text-foreground md:px-4 md:py-3">
                  <div className="flex items-center gap-3">
                    <div className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-secondary text-muted-foreground">
                      {rowThumbnail ? (
                        <CatalogueImage
                          key={rowThumbnail}
                          src={rowThumbnail}
                          alt={`${category.name} thumbnail`}
                          className="absolute inset-0 size-full object-cover object-center"
                          fallback="Image unavailable"
                        />
                      ) : (
                        <ImageIcon
                          className="size-4"
                          role="img"
                          aria-label={`${category.name} placeholder thumbnail`}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="block truncate">{category.name}</span>
                    </div>
                  </div>
                </td>
                <td className="hidden font-mono text-xs text-muted-foreground md:table-cell md:px-4 md:py-3">
                  {category.slug}
                </td>
                <td className="shrink-0 md:table-cell md:px-4 md:py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium md:px-2.5 md:text-xs ${
                      category.is_active
                        ? "bg-success/10 text-success-text"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {category.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="shrink-0 md:px-4 md:py-3">
                  <div className="flex justify-end gap-1.5 md:gap-2">
                    <Button type="button" size="sm" variant="outline" className="rounded-lg normal-case tracking-normal" aria-label={`Edit ${category.name}`} disabled={submitting} onClick={() => handleEdit(category)}>
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="rounded-lg normal-case tracking-normal"
                      disabled={submitting}
                      onClick={() => saveCategory({ isActive: !category.is_active }, category.id)}
                    >
                      {category.is_active ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
