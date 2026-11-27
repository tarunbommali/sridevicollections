"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { compressImageForUpload } from "@/features/images/client-compress";
import type { ProductImageRow } from "@/features/images/service";

interface ImageUploaderProps {
  productId: string;
  initialImages: ProductImageRow[];
}

export function ImageUploader({
  productId,
  initialImages,
}: ImageUploaderProps) {
  const [images, setImages] = useState<ProductImageRow[]>(initialImages);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function uploadSingleFile(file: File, replaceImageId?: string) {
    setError(null);
    setUploading(true);
    try {
      const compressed = await compressImageForUpload(file);

      const sigRes = await fetch("/api/v1/admin/images/signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          purpose: "product_image",
          mimeType: compressed.mimeType,
          fileSizeBytes: compressed.blob.size,
          replaceImageId,
        }),
      });
      const sigJson = await sigRes.json();
      if (!sigRes.ok || !sigJson.success) {
        throw new Error(
          sigJson.error?.message ?? "Failed to create upload session.",
        );
      }

      const session = sigJson.data as {
        sessionId: string;
        apiKey: string;
        timestamp: number;
        signature: string;
        publicId: string;
        uploadUrl: string;
      };

      const formData = new FormData();
      formData.append("file", compressed.blob);
      formData.append("api_key", session.apiKey);
      formData.append("timestamp", String(session.timestamp));
      formData.append("signature", session.signature);
      formData.append("public_id", session.publicId);

      const cloudRes = await fetch(session.uploadUrl, {
        method: "POST",
        body: formData,
      });
      if (!cloudRes.ok) {
        throw new Error("Image upload to Cloudinary failed.");
      }
      const cloudJson = (await cloudRes.json()) as {
        public_id: string;
        asset_id: string;
        secure_url: string;
        format: string;
        width: number;
        height: number;
        bytes: number;
      };

      const regRes = await fetch(`/api/v1/admin/products/${productId}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.sessionId,
          cloudinaryPublicId: cloudJson.public_id,
          assetId: cloudJson.asset_id,
          secureUrl: cloudJson.secure_url,
          format: cloudJson.format,
          width: cloudJson.width,
          height: cloudJson.height,
          fileSizeBytes: cloudJson.bytes,
          replaceImageId: replaceImageId ?? null,
        }),
      });
      const regJson = await regRes.json();
      if (!regRes.ok || !regJson.success) {
        throw new Error(
          regJson.error?.message ?? "Failed to verify and attach image.",
        );
      }

      const attached = regJson.data.image as ProductImageRow;
      setImages((prev) =>
        replaceImageId
          ? prev.map((img) => (img.id === replaceImageId ? attached : img))
          : [...prev, attached],
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    await uploadSingleFile(file);
  }

  async function handleSetPrimary(imageId: string) {
    setError(null);
    const res = await fetch(`/api/v1/admin/images/${imageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrimary: true }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to update primary image.");
      return;
    }
    setImages((prev) =>
      prev.map((img) => ({ ...img, is_primary: img.id === imageId })),
    );
  }

  async function handleDelete(imageId: string) {
    setError(null);
    const res = await fetch(`/api/v1/admin/images/${imageId}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to delete image.");
      return;
    }
    const listRes = await fetch(`/api/v1/admin/products/${productId}/images`);
    const listJson = await listRes.json();
    if (listRes.ok && listJson.success) {
      setImages(listJson.data.images);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);

    const res = await fetch(
      `/api/v1/admin/products/${productId}/images/reorder`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageIds: next.map((img) => img.id) }),
      },
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to reorder images.");
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Product Images ({images.length}/4)
          </h2>
          <p className="text-xs text-muted-foreground">
            JPEG, PNG, or WebP. Resized to max 1200px and compressed under 1 MB.
          </p>
        </div>

        <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          {uploading ? "Uploading..." : "Upload Image"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelect}
            disabled={uploading || images.length >= 4}
            className="sr-only"
          />
        </label>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

      {images.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No images uploaded yet. Storefront will show a placeholder until an
          image is added.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {images.map((image, index) => (
            <div
              key={image.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-white p-3"
            >
              <div className="relative aspect-square overflow-hidden rounded-md bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.secure_url}
                  alt={image.alt_text ?? "Product image"}
                  className="h-full w-full object-cover"
                />
                {image.is_primary ? (
                  <span className="absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                    Primary
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {!image.is_primary ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleSetPrimary(image.id)}
                  >
                    Set Primary
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={index === 0}
                  onClick={() => handleMove(index, -1)}
                >
                  ←
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={index === images.length - 1}
                  onClick={() => handleMove(index, 1)}
                >
                  →
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => handleDelete(image.id)}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
