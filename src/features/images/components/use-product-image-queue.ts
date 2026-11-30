"use client";

import { useEffect, useRef, useState } from "react";
import { validateImageUpload } from "../client-compress";
import { imageJson, requestImageData, uploadProductImage, uploadSessionExpired, type UploadedImage } from "../product-image-upload";
import type { ProductImageRow } from "../service";

export const PRODUCT_IMAGE_LIMIT = 4;

export interface PendingImage {
  id: number;
  file: File;
  preview: string;
  phase: "queued" | "preparing" | "uploading" | "attaching" | "failed";
  progress?: number;
  error?: string;
  uploaded?: UploadedImage;
}

async function hasSameContents(file: File, candidates: Iterable<File>) {
  const matchingSizes = [...candidates].filter((candidate) => candidate.size === file.size);
  if (matchingSizes.length === 0) return false;
  const bytes = new Uint8Array(await file.arrayBuffer());
  for (const candidate of matchingSizes) {
    const other = new Uint8Array(await candidate.arrayBuffer());
    if (bytes.every((byte, index) => byte === other[index])) return true;
  }
  return false;
}

export function useProductImageQueue(productId: string, initialImages: ProductImageRow[]) {
  const [images, setImages] = useState(initialImages);
  const [pending, setPending] = useState<PendingImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  const saved = useRef(initialImages);
  const entries = useRef<PendingImage[]>([]);
  const nextId = useRef(0);
  const verifiedFiles = useRef(new Map<number | string, File>());
  const active = useRef<{ id: number; controller: AbortController } | null>(null);
  const managingRef = useRef(false);
  const endpoint = `/api/v1/admin/products/${productId}/images`;

  useEffect(() => () => {
    active.current?.controller.abort();
    for (const entry of entries.current) URL.revokeObjectURL(entry.preview);
    entries.current = [];
    verifiedFiles.current.clear();
  }, []);

  function updateEntries(next: PendingImage[]) {
    entries.current = next;
    setPending(next);
  }

  function updateEntry(id: number, patch: Partial<PendingImage>) {
    updateEntries(entries.current.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));
  }

  function removeEntry(entry: PendingImage) {
    verifiedFiles.current.delete(entry.id);
    URL.revokeObjectURL(entry.preview);
    updateEntries(entries.current.filter((item) => item.id !== entry.id));
  }

  function updateImages(next: ProductImageRow[]) {
    saved.current = next;
    setImages(next);
  }

  async function runQueue() {
    if (active.current || managingRef.current) return;
    for (let entry = entries.current.find((item) => item.phase === "queued"); entry; entry = entries.current.find((item) => item.phase === "queued")) {
      const { id, file } = entry;
      const controller = new AbortController();
      const { signal } = controller;
      active.current = { id, controller };
      let uploaded = entry.uploaded;
      updateEntry(id, { phase: "preparing", error: undefined });
      try {
        if (!verifiedFiles.current.has(id)) {
          const duplicate = await hasSameContents(file, verifiedFiles.current.values());
          signal.throwIfAborted();
          if (duplicate) {
            setError(`${file.name} is already in this upload session.`);
            removeEntry(entry);
            continue;
          }
          verifiedFiles.current.set(id, file);
        }
        uploaded ??= await uploadProductImage(productId, file, signal, (progress) => {
          if (!signal.aborted) updateEntry(id, { phase: "uploading", progress });
        });
        signal.throwIfAborted();
        updateEntry(id, { phase: "attaching" });
        const { image } = await requestImageData<{ image: ProductImageRow }>(
          endpoint, "Failed to attach the uploaded image.", imageJson("POST", uploaded),
        );
        signal.throwIfAborted();
        if (!saved.current.some((item) => item.id === image.id)) updateImages([...saved.current, image]);
        verifiedFiles.current.set(image.id, file);
        removeEntry(entry);
      } catch (cause) {
        if (!signal.aborted) {
          updateEntry(id, {
            phase: "failed",
            error: cause instanceof Error ? cause.message : "Image upload failed.",
            uploaded: uploadSessionExpired(cause) ? undefined : uploaded,
          });
        }
      } finally {
        active.current = null;
      }
    }
  }

  function addFiles(files: File[]) {
    if (managingRef.current || files.length === 0) return;
    const available = PRODUCT_IMAGE_LIMIT - saved.current.length - entries.current.length;
    const additions: PendingImage[] = [];
    const messages = new Set<string>();
    for (const file of files) {
      try {
        validateImageUpload(file);
        if (additions.length >= available) {
          messages.add("You can add up to four images. Remove an image to make room.");
          break;
        }
        additions.push({ id: ++nextId.current, file, preview: URL.createObjectURL(file), phase: "queued" });
      } catch (cause) {
        messages.add(cause instanceof Error ? cause.message : "This file cannot be uploaded.");
      }
    }
    setError([...messages].join(" ") || null);
    updateEntries([...entries.current, ...additions]);
    void runQueue();
  }

  function discard(id: number) {
    const entry = entries.current.find((item) => item.id === id);
    if (!entry || entry.phase === "attaching") return;
    if (active.current?.id === id) active.current.controller.abort();
    removeEntry(entry);
  }

  function retry(id: number) {
    if (managingRef.current || entries.current.find((item) => item.id === id)?.phase !== "failed") return;
    setError(null);
    updateEntry(id, { phase: "queued", progress: undefined, error: undefined });
    void runQueue();
  }

  async function manage(operation: () => Promise<void>) {
    if (managingRef.current || active.current) return;
    managingRef.current = true;
    setManaging(true);
    setError(null);
    try {
      await operation();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update product images.");
    } finally {
      managingRef.current = false;
      setManaging(false);
    }
  }

  function removeImage(image: ProductImageRow) {
    return manage(async () => {
      await requestImageData(`/api/v1/admin/images/${image.id}`, "Failed to remove the image.", { method: "DELETE" });
      verifiedFiles.current.delete(image.id);
      const remaining = saved.current.filter((item) => item.id !== image.id);
      // The server promotes the first remaining image when the primary is removed.
      updateImages(remaining.map((item, index) => image.is_primary && index === 0 ? { ...item, is_primary: true } : item));
      const { images: latest } = await requestImageData<{ images: ProductImageRow[] }>(endpoint, "Image removed. Reload to verify the latest image list.");
      updateImages(latest);
    });
  }

  function makePrimary(id: string) {
    return manage(async () => {
      await requestImageData(`/api/v1/admin/images/${id}`, "Failed to set the primary image.", imageJson("PATCH", { isPrimary: true }));
      updateImages(saved.current.map((image) => ({ ...image, is_primary: image.id === id })));
    });
  }

  function moveImage(id: string, target: number) {
    return manage(async () => {
      const next = [...saved.current];
      const from = next.findIndex((image) => image.id === id);
      if (from < 0 || target < 0 || target >= next.length || target === from) return;
      const [moved] = next.splice(from, 1);
      next.splice(target, 0, moved);
      const { images: latest } = await requestImageData<{ images: ProductImageRow[] }>(
        `${endpoint}/reorder`, "Failed to reorder the images.", imageJson("PATCH", { imageIds: next.map((image) => image.id) }),
      );
      updateImages(latest);
    });
  }

  return { images, pending, error, managing, addFiles, discard, retry, removeImage, makePrimary, moveImage };
}
