"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  ImagePlus,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageUploader } from "@/features/images/components/image-uploader";
import type { ProductImageRow } from "@/features/images/service";
import {
  PRODUCT_IMAGE_BACKGROUNDS,
  PRODUCT_IMAGE_RESOLUTIONS,
  buildProductImagePrompt,
  type ProductImageBackgroundId,
} from "@/features/branding/product-image-constants";

export interface BrandingCategoryOption {
  id: string;
  name: string;
}

export interface BrandingProductOption {
  id: string;
  name: string;
  sku: string;
  category_id: string | null;
}

interface LocalPhotoItem {
  id: string;
  name: string;
  dataUrl: string;
  file: File;
}

const MAX_PHOTOS = 4;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function ProductImageStudio({
  categories,
  products,
}: {
  categories: BrandingCategoryOption[];
  products: BrandingProductOption[];
}) {
  const originalInputRef = useRef<HTMLInputElement | null>(null);
  const editedInputRef = useRef<HTMLInputElement | null>(null);

  const [productQuery, setProductQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [manualProductName, setManualProductName] = useState("");
  const [categoryId, setCategoryId] = useState<string>(categories[0]?.id ?? "");

  const [originalPhotos, setOriginalPhotos] = useState<LocalPhotoItem[]>([]);
  const [originalError, setOriginalError] = useState<string | null>(null);
  const [dragOriginal, setDragOriginal] = useState(false);

  const [backgroundId, setBackgroundId] =
    useState<ProductImageBackgroundId>("white");
  const [resolutionId, setResolutionId] = useState<string>("1080");
  const [outputCount, setOutputCount] = useState<number>(1);
  const [preserveAppearance, setPreserveAppearance] = useState(true);
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [promptVisible, setPromptVisible] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [clipboardError, setClipboardError] = useState<string | null>(null);

  // Existing product catalogue images
  const [existingImages, setExistingImages] = useState<ProductImageRow[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [imagesLoadError, setImagesLoadError] = useState<string | null>(null);

  // Manual product edited image staging (before product creation)
  const [stagedEdited, setStagedEdited] = useState<LocalPhotoItem[]>([]);
  const [stagedPrimaryId, setStagedPrimaryId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 20);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
      )
      .slice(0, 20);
  }, [products, productQuery]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId],
  );

  const selectedCategoryName = useMemo(
    () =>
      categories.find((c) => c.id === categoryId)?.name ??
      "Everyday essentials",
    [categories, categoryId],
  );

  const effectiveProductName = selectedProduct?.name ?? manualProductName;

  const promptText = useMemo(
    () =>
      buildProductImagePrompt({
        productName: effectiveProductName,
        categoryName: selectedCategoryName,
        backgroundId,
        resolutionId,
        outputCount,
        originalCount: originalPhotos.length,
        preserveAppearance,
        additionalInstructions,
      }),
    [
      effectiveProductName,
      selectedCategoryName,
      backgroundId,
      resolutionId,
      outputCount,
      originalPhotos.length,
      preserveAppearance,
      additionalInstructions,
    ],
  );

  async function handleSelectExistingProduct(id: string) {
    setSelectedProductId(id);
    setImagesLoadError(null);
    if (!id) {
      setExistingImages([]);
      setLoadingImages(false);
      return;
    }

    const prod = products.find((p) => p.id === id);
    if (prod) {
      setCategoryId(prod.category_id ?? "");
      setManualProductName(prod.name);
    }

    setLoadingImages(true);
    try {
      const res = await fetch(`/api/v1/admin/products/${id}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        setImagesLoadError(
          json.error?.message ?? "Failed to load existing product images.",
        );
        setExistingImages([]);
        return;
      }
      setExistingImages((json.data?.product?.images ?? []) as ProductImageRow[]);
    } catch {
      setImagesLoadError("Failed to load existing product images.");
      setExistingImages([]);
    } finally {
      setLoadingImages(false);
    }
  }

  function addPhotos(
    files: FileList | null,
    target: "original" | "edited",
  ) {
    if (!files || files.length === 0) return;
    setOriginalError(null);

    const currentList = target === "original" ? originalPhotos : stagedEdited;
    const remaining = MAX_PHOTOS - currentList.length;
    if (remaining <= 0) {
      setOriginalError(`Maximum of ${MAX_PHOTOS} photos allowed.`);
      return;
    }

    const validFiles = Array.from(files).slice(0, remaining);
    for (const file of validFiles) {
      if (!ACCEPTED_TYPES.has(file.type)) {
        setOriginalError("Use JPG, PNG, or WebP images only.");
        continue;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setOriginalError("Each image must be 5 MB or smaller.");
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        const item: LocalPhotoItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          dataUrl: reader.result,
          file,
        };
        if (target === "original") {
          setOriginalPhotos((prev) => {
            if (prev.length >= MAX_PHOTOS) return prev;
            const next = [...prev, item];
            setOutputCount(next.length);
            return next;
          });
        } else {
          setStagedEdited((prev) => {
            if (prev.length >= MAX_PHOTOS) return prev;
            const next = [...prev, item];
            if (!stagedPrimaryId) setStagedPrimaryId(item.id);
            return next;
          });
        }
      };
      reader.readAsDataURL(file);
    }
  }

  function removePhoto(id: string, target: "original" | "edited") {
    if (target === "original") {
      setOriginalPhotos((prev) => prev.filter((p) => p.id !== id));
      if (originalInputRef.current) originalInputRef.current.value = "";
    } else {
      setStagedEdited((prev) => {
        const next = prev.filter((p) => p.id !== id);
        if (stagedPrimaryId === id) {
          setStagedPrimaryId(next[0]?.id ?? null);
        }
        return next;
      });
      if (editedInputRef.current) editedInputRef.current.value = "";
    }
  }

  function movePhoto(
    index: number,
    dir: -1 | 1,
    target: "original" | "edited",
  ) {
    const setter = target === "original" ? setOriginalPhotos : setStagedEdited;
    setter((prev) => {
      const nextIndex = index + dir;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
  }

  async function copyPrompt() {
    setClipboardError(null);
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedKey("prompt");
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setClipboardError("Clipboard blocked by your browser.");
    }
  }

  async function copyPhotoToClipboard(photo: LocalPhotoItem) {
    setClipboardError(null);
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        throw new Error("Unsupported");
      }
      const img = new window.Image();
      img.src = photo.dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Load failed"));
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.drawImage(img, 0, 0);
      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Encode failed"))),
          "image/png",
        );
      });
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": pngBlob }),
      ]);
      setCopiedKey(photo.id);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setClipboardError(
        "Direct image copy is not supported here. Use Download instead.",
      );
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      {/* Left Column: Product info, Original photos, Preferences */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Product Image Studio
          </h2>
          <p className="text-xs text-muted-foreground">
            Convert original store photos into clean 1:1 catalogue images (max 4
            per product).
          </p>
        </div>

        {/* Product selection */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Product information
          </h3>

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-foreground">
              Select existing product (optional)
            </span>
            <input
              type="text"
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
              placeholder="Search by product name or SKU..."
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <select
              aria-label="Existing product"
              value={selectedProductId}
              onChange={(e) => handleSelectExistingProduct(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            >
              <option value="">New / unlisted product (manual entry)</option>
              {filteredProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </label>

          {!selectedProductId ? (
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-foreground">Product name</span>
              <input
                type="text"
                value={manualProductName}
                onChange={(e) => setManualProductName(e.target.value)}
                placeholder="e.g. Lavender Artificial Bouquet"
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
              />
            </label>
          ) : null}

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-foreground">Category</span>
            <select
              aria-label="Product category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            >
              {categories.length === 0 ? (
                <option value="">Everyday essentials</option>
              ) : (
                categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))
              )}
            </select>
          </label>
        </div>

        <hr className="border-border" />

        {/* Original photo upload */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Original photos
            </h3>
            <span className="text-xs font-medium text-muted-foreground">
              {originalPhotos.length}/{MAX_PHOTOS}
            </span>
          </div>

          <input
            ref={originalInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            aria-label="Upload original product photos"
            onChange={(e) => addPhotos(e.target.files, "original")}
            className="sr-only"
          />

          {originalPhotos.length < MAX_PHOTOS ? (
            <button
              type="button"
              onClick={() => originalInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOriginal(true);
              }}
              onDragLeave={() => setDragOriginal(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOriginal(false);
                addPhotos(e.dataTransfer.files, "original");
              }}
              className={`flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-3 text-center transition ${
                dragOriginal
                  ? "border-primary bg-primary/5"
                  : "border-border bg-background hover:border-primary/60"
              }`}
            >
              <ImagePlus className="h-5 w-5 text-primary" />
              <span className="text-xs font-medium text-foreground">
                Add photo — Browse or drop
              </span>
              <span className="text-[11px] text-muted-foreground">
                Upload up to 4 original photos (JPG, PNG, WebP)
              </span>
            </button>
          ) : null}

          {originalError ? (
            <p className="text-xs text-destructive">{originalError}</p>
          ) : null}

          {originalPhotos.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5">
              {originalPhotos.map((photo, index) => (
                <div
                  key={photo.id}
                  className="rounded-lg border border-border bg-background p-2 space-y-2"
                >
                  <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.dataUrl}
                      alt={photo.name}
                      className="max-h-full w-auto object-contain"
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${photo.name}`}
                      onClick={() => removePhoto(photo.id, "original")}
                      className="absolute right-1 top-1 rounded-full bg-card/90 p-1 text-foreground shadow-sm hover:bg-destructive hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="truncate text-[11px] font-medium text-foreground">
                    {index + 1}. {photo.name}
                  </p>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={index === 0}
                        aria-label="Move left"
                        onClick={() => movePhoto(index, -1, "original")}
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={index === originalPhotos.length - 1}
                        aria-label="Move right"
                        onClick={() => movePhoto(index, 1, "original")}
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Copy ${photo.name}`}
                        onClick={() => copyPhotoToClipboard(photo)}
                      >
                        {copiedKey === photo.id ? (
                          <Check className="h-3.5 w-3.5 text-primary" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <a
                        href={photo.dataUrl}
                        download={photo.name}
                        aria-label={`Download ${photo.name}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <hr className="border-border" />

        {/* Image preferences */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Image preferences
          </h3>

          <fieldset className="space-y-1.5 text-sm">
            <legend className="font-medium text-foreground">Background</legend>
            <div className="flex flex-wrap gap-2">
              {PRODUCT_IMAGE_BACKGROUNDS.map((bg) => {
                const selected = backgroundId === bg.id;
                return (
                  <label
                    key={bg.id}
                    className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-medium transition ${
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground"
                    }`}
                  >
                    <input
                      type="radio"
                      name="product-img-bg"
                      value={bg.id}
                      checked={selected}
                      onChange={() => setBackgroundId(bg.id)}
                      className="sr-only"
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-border"
                      style={{ backgroundColor: bg.hex }}
                    />
                    {bg.label}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-foreground">
                Image resolution
              </span>
              <select
                value={resolutionId}
                onChange={(e) => setResolutionId(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              >
                {PRODUCT_IMAGE_RESOLUTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            <fieldset className="space-y-1 text-sm">
              <legend className="font-medium text-foreground">
                Output images
              </legend>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setOutputCount(num)}
                    className={`min-h-11 flex-1 rounded-lg border text-sm font-medium transition ${
                      outputCount === num
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={preserveAppearance}
              onChange={(e) => setPreserveAppearance(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Preserve original product appearance
          </label>

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-foreground">
              Additional instructions (optional)
            </span>
            <textarea
              rows={2}
              value={additionalInstructions}
              onChange={(e) => setAdditionalInstructions(e.target.value)}
              placeholder="e.g. Show clasp detail clearly in image 2"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            className="min-h-11 w-full sm:flex-1"
            onClick={() => setPromptVisible(true)}
          >
            <Sparkles className="mr-1.5 h-4 w-4" /> Generate prompt
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full sm:flex-1"
            onClick={copyPrompt}
          >
            {copiedKey === "prompt" ? (
              <>
                <Check className="mr-1.5 h-4 w-4" /> Copied AI prompt
              </>
            ) : (
              <>
                <Copy className="mr-1.5 h-4 w-4" /> Copy AI prompt
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Right Column: Generated AI Prompt + Edited Image Review / Save */}
      <div className="space-y-4">
        {clipboardError ? (
          <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {clipboardError}
          </p>
        ) : null}

        {promptVisible ? (
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Generated AI prompt
                </h3>
                <p className="text-xs text-muted-foreground">
                  Copy this prompt and paste with your original photos into
                  ChatGPT or your image editor.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={copyPrompt}
              >
                {copiedKey === "prompt" ? "Copied" : "Copy"}
              </Button>
            </div>
            <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground">
              {promptText}
            </pre>
          </div>
        ) : null}

        {/* Edited Image Review & Save to Product Catalogue */}
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Save edited images to catalogue
            </h3>
            <p className="text-xs text-muted-foreground">
              Maximum 4 images per product (1 primary + up to 3 gallery images).
            </p>
          </div>

          {selectedProduct ? (
            loadingImages ? (
              <p className="text-xs text-muted-foreground">
                Loading existing product images...
              </p>
            ) : imagesLoadError ? (
              <p className="text-xs text-destructive">{imagesLoadError}</p>
            ) : (
              <ImageUploader
                key={`${selectedProduct.id}-${existingImages.length}`}
                productId={selectedProduct.id}
                initialImages={existingImages}
              />
            )
          ) : (
            <div className="space-y-3">
              <input
                ref={editedInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                aria-label="Upload edited product images"
                onChange={(e) => addPhotos(e.target.files, "edited")}
                className="sr-only"
              />
              {stagedEdited.length < MAX_PHOTOS ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-10 w-full"
                  onClick={() => editedInputRef.current?.click()}
                >
                  <ImagePlus className="mr-1.5 h-4 w-4" /> Review edited images (
                  {stagedEdited.length}/{MAX_PHOTOS})
                </Button>
              ) : null}

              {stagedEdited.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {stagedEdited.map((photo, index) => {
                    const isPrimary = stagedPrimaryId === photo.id;
                    return (
                      <div
                        key={photo.id}
                        className={`rounded-lg border p-2 space-y-2 ${
                          isPrimary
                            ? "border-primary bg-primary/5"
                            : "border-border bg-background"
                        }`}
                      >
                        <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded bg-white">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photo.dataUrl}
                            alt={photo.name}
                            className="max-h-full w-auto object-contain"
                          />
                          {isPrimary ? (
                            <span className="absolute left-1 top-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Primary
                            </span>
                          ) : null}
                          <button
                            type="button"
                            aria-label={`Remove edited ${photo.name}`}
                            onClick={() => removePhoto(photo.id, "edited")}
                            className="absolute right-1 top-1 rounded-full bg-card/90 p-1 text-foreground shadow-sm hover:bg-destructive hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          {!isPrimary ? (
                            <button
                              type="button"
                              onClick={() => setStagedPrimaryId(photo.id)}
                              className="text-[11px] font-medium text-primary hover:underline"
                            >
                              Set primary
                            </button>
                          ) : (
                            <span className="text-[11px] font-medium text-primary">
                              Image {index + 1}
                            </span>
                          )}
                          <a
                            href={photo.dataUrl}
                            download={`edited-${index + 1}-${photo.name}`}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:text-primary"
                          >
                            <Download className="h-3 w-3" /> Save
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              <p className="text-xs text-muted-foreground">
                Select an existing product above to save directly to the
                catalogue, or{" "}
                <Link
                  href="/admin/products/new"
                  className="font-medium text-primary hover:underline"
                >
                  create the product first
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
