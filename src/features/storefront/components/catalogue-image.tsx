"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cloudinaryScaledImage } from "@/lib/cloudinary/delivery";

export function CatalogueImage({ src, alt, className, fallback, loading, sizes }: {
  src: string;
  alt: string;
  className: string;
  fallback?: string;
  loading?: "eager" | "lazy";
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [useOriginal, setUseOriginal] = useState(false);
  if (failed) return fallback ? (
    <div className="flex h-full items-center justify-center gap-2 px-3 text-center text-xs text-muted-foreground">
      <ImageOff aria-hidden="true" className="size-4 shrink-0" /> {fallback}
    </div>
  ) : null;

  const srcSet = sizes && cloudinaryScaledImage(src, 240) !== src && !useOriginal
    ? [240, 360, 540, 720, 1080, 1440].map((width) =>
      `${cloudinaryScaledImage(src, width)} ${width}w`,
    ).join(", ")
    : undefined;

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} srcSet={srcSet} sizes={srcSet ? sizes : undefined} loading={loading} alt={alt} className={className} onError={() => {
    if (srcSet) setUseOriginal(true);
    else setFailed(true);
  }} />;
}
