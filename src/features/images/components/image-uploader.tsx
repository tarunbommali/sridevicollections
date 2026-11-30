"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { IMAGE_UPLOAD_ACCEPT } from "../client-compress";
import type { ProductImageRow } from "../service";
import { PRODUCT_IMAGE_LIMIT, useProductImageQueue, type PendingImage } from "./use-product-image-queue";

interface ImageUploaderProps {
  productId: string;
  initialImages: ProductImageRow[];
}

const iconControl = "grid min-h-11 min-w-0 place-items-center rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-35";
const closeControl = `${iconControl} absolute right-1 top-1 size-11 bg-card/95 text-foreground shadow-sm`;

function Thumbnail({ src, alt, onClick }: { src: string; alt: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={`Preview ${alt}`} onClick={onClick} className="block aspect-square w-full overflow-hidden rounded-lg bg-muted focus-visible:outline-2 focus-visible:outline-primary">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} draggable={false} className="size-full object-cover" />
    </button>
  );
}

function PendingTile({ entry, onPreview, onDiscard, onRetry, managing }: {
  entry: PendingImage;
  onPreview: () => void;
  onDiscard: () => void;
  onRetry: () => void;
  managing: boolean;
}) {
  const failed = entry.phase === "failed";
  const label = {
    queued: "Waiting to upload",
    preparing: "Preparing image",
    uploading: `Uploading · ${entry.progress ?? 0}%`,
    attaching: "Saving image",
    failed: "Upload failed",
  }[entry.phase];

  return (
    <li className="relative min-w-0 space-y-1.5">
      <Thumbnail src={entry.preview} alt={entry.file.name} onClick={onPreview} />
      {entry.phase !== "attaching" ? (
        <button type="button" aria-label={`${failed ? "Dismiss" : "Cancel"} ${entry.file.name}`} title={failed ? "Dismiss upload" : "Cancel upload"} onClick={onDiscard} className={closeControl}>
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
      <p className="truncate text-xs text-muted-foreground" title={entry.file.name}>{entry.file.name}</p>
      <p className={failed ? "text-xs font-medium text-destructive" : "text-xs font-medium"} role={failed ? "alert" : undefined}>
        {label}
        {failed ? <span className="mt-1 block break-words font-normal">{entry.error}</span> : null}
      </p>
      {entry.phase === "uploading" ? (
        <progress value={entry.progress ?? 0} max={100} aria-label={`Upload progress for ${entry.file.name}`} className="block h-1.5 w-full accent-primary" />
      ) : null}
      {failed ? (
        <Button type="button" variant="outline" size="sm" className="min-h-11 rounded-lg normal-case tracking-normal" disabled={managing} onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </li>
  );
}

export function ImageUploader({ productId, initialImages }: ImageUploaderProps) {
  const { images, pending, error, managing, addFiles, discard, retry, removeImage, makePrimary, moveImage } = useProductImageQueue(productId, initialImages);
  const [dragOver, setDragOver] = useState(false);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | number | null>(null);
  const dragDepth = useRef(0);
  const draggedImage = useRef<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const previewTitleId = useId();
  const hasImages = images.length + pending.length > 0;
  const canAdd = !managing && images.length + pending.length < PRODUCT_IMAGE_LIMIT;
  const canManage = !managing && !pending.some((entry) => entry.phase !== "failed");
  const savedPreview = images.find((image) => image.id === previewId);
  const pendingPreview = pending.find((entry) => entry.id === previewId);
  const preview = savedPreview
    ? { src: savedPreview.secure_url, alt: savedPreview.alt_text ?? `Product image ${images.indexOf(savedPreview) + 1}` }
    : pendingPreview ? { src: pendingPreview.preview, alt: pendingPreview.file.name } : null;

  function isFileDrag(event: DragEvent) {
    return event.dataTransfer.types.includes("Files");
  }

  function resetDrag() {
    draggedImage.current = null;
    dragDepth.current = 0;
    setDragOver(false);
    setDragTarget(null);
  }

  return (
    <section
      aria-labelledby={titleId}
      onPaste={(event) => {
        const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
        if (files.length === 0) {
          for (const item of event.clipboardData.items) {
            if (item.kind !== "file" || !item.type.startsWith("image/")) continue;
            const file = item.getAsFile();
            if (file) files.push(file);
          }
        }
        if (files.length === 0) return;
        event.preventDefault();
        addFiles(files);
      }}
      onDragEnter={(event) => {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        dragDepth.current++;
        if (canAdd) setDragOver(true);
      }}
      onDragLeave={(event) => {
        if (!isFileDrag(event)) return;
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragOver(false);
      }}
      onDragOver={(event) => {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = canAdd ? "copy" : "none";
      }}
      onDrop={(event) => {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        resetDrag();
        addFiles(Array.from(event.dataTransfer.files));
      }}
      className={`space-y-3 rounded-xl border p-4 transition-colors sm:p-6 ${dragOver ? "border-primary bg-primary/5" : "border-border bg-card"}`}
    >
      <header className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-base font-semibold">Product images</h2>
        <span className="text-sm tabular-nums text-muted-foreground" aria-live="polite">{images.length} of {PRODUCT_IMAGE_LIMIT} images</span>
      </header>
      <input
        ref={input}
        type="file"
        accept={IMAGE_UPLOAD_ACCEPT}
        multiple
        hidden
        aria-label="Choose product images"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          addFiles(files);
        }}
      />

      {error ? <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

      {!hasImages ? (
        <button
          type="button"
          aria-label="Browse images"
          onClick={() => input.current?.click()}
          className={`flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-4 text-center transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary ${dragOver ? "border-primary bg-primary/10" : "border-border bg-background"}`}
        >
          <Upload aria-hidden="true" className="size-5 text-primary" />
          <span className="text-sm font-medium">{dragOver ? "Drop images to upload" : "Drag and drop images here"}</span>
          <span className="text-sm font-medium text-primary underline underline-offset-2">Browse images</span>
          <span className="text-xs text-muted-foreground">
            JPEG, PNG, WebP · Up to four images
            <span className="hidden [@media(pointer:fine)]:inline"> · Paste with <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>V</kbd></span>
          </span>
        </button>
      ) : (
        <ul className="grid grid-cols-2 items-start gap-3 lg:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={image.id}
              className={`relative min-w-0 rounded-lg ${dragTarget === image.id ? "ring-2 ring-primary ring-offset-2" : ""}`}
              draggable={canManage && images.length > 1}
              onDragStart={(event) => {
                if (!canManage || images.length < 2) return;
                draggedImage.current = image.id;
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", image.id);
              }}
              onDragOver={(event) => {
                if (!draggedImage.current) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                if (draggedImage.current !== image.id) setDragTarget(image.id);
              }}
              onDragLeave={() => setDragTarget((target) => target === image.id ? null : target)}
              onDragEnd={resetDrag}
              onDrop={(event) => {
                if (!draggedImage.current) return;
                event.preventDefault();
                void moveImage(draggedImage.current, index);
                resetDrag();
              }}
            >
              <Thumbnail src={image.secure_url} alt={image.alt_text ?? `Product image ${index + 1}`} onClick={() => setPreviewId(image.id)} />
              {image.is_primary ? <span className="pointer-events-none absolute top-2 left-2 rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground">Primary</span> : null}
              <button type="button" title="Remove image" aria-label={`Remove image ${index + 1}`} className={closeControl} disabled={!canManage} onClick={() => void removeImage(image)}>
                <X aria-hidden="true" className="size-4" />
              </button>
              <div className="mt-1 grid grid-cols-3">
                <button type="button" title="Move earlier" aria-label={`Move image ${index + 1} earlier`} className={iconControl} disabled={!canManage || index === 0} onClick={() => void moveImage(image.id, index - 1)}>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                </button>
                <button type="button" title={image.is_primary ? "Primary image" : "Set as primary"} aria-label={`Set image ${index + 1} as primary`} aria-pressed={image.is_primary} className={iconControl} disabled={!canManage || image.is_primary} onClick={() => void makePrimary(image.id)}>
                  <Star aria-hidden="true" className={`size-4 ${image.is_primary ? "fill-primary text-primary" : ""}`} />
                </button>
                <button type="button" title="Move later" aria-label={`Move image ${index + 1} later`} className={iconControl} disabled={!canManage || index + 1 === images.length} onClick={() => void moveImage(image.id, index + 1)}>
                  <ArrowRight aria-hidden="true" className="size-4" />
                </button>
              </div>
            </li>
          ))}
          {pending.map((entry) => (
            <PendingTile key={entry.id} entry={entry} managing={managing} onPreview={() => setPreviewId(entry.id)} onDiscard={() => discard(entry.id)} onRetry={() => retry(entry.id)} />
          ))}
          {canAdd ? (
            <li>
              <button type="button" onClick={() => input.current?.click()} className={`flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-2 text-sm font-medium text-primary transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary ${dragOver ? "border-primary bg-primary/10" : "border-border bg-background"}`}>
                <ImagePlus aria-hidden="true" className="size-5" />
                {dragOver ? "Drop images" : "Add image"}
              </button>
            </li>
          ) : null}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        {images.length > 1 ? "Drag images or use the arrows to reorder. The primary image appears on the product card." : "Images are resized to 1200 px or less and compressed to fit within 1 MB."}
      </p>

      <Sheet open={Boolean(preview)} onOpenChange={(open) => !open && setPreviewId(null)} side="responsive" labelledBy={previewTitleId} closeLabel="Close image preview">
        {preview ? (
          <SheetContent className="gap-3 p-5">
            <SheetTitle className="pr-10"><span id={previewTitleId}>Image preview</span></SheetTitle>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.src} alt={preview.alt} className="max-h-[70dvh] w-full rounded-lg object-contain" />
          </SheetContent>
        ) : null}
      </Sheet>
    </section>
  );
}
