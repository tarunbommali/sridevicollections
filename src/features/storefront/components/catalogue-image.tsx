"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";

export function CatalogueImage({ src, alt, className, fallback }: {
  src: string;
  alt: string;
  className: string;
  fallback?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return fallback ? (
    <div className="flex h-full items-center justify-center gap-2 px-3 text-center text-xs text-muted-foreground">
      <ImageOff aria-hidden="true" className="size-4 shrink-0" /> {fallback}
    </div>
  ) : null;

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}
