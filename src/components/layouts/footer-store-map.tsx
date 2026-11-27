"use client";

import { useEffect, useState } from "react";
import { useLocale, getDictionary } from "@/components/shared/language-switcher";

export function FooterStoreMap({ src }: { src: string }) {
  const [desktop, setDesktop] = useState(false);
  const { footer } = getDictionary(useLocale());

  useEffect(() => {
    const media = window.matchMedia("(min-width: 48rem)");
    const update = () => setDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return desktop ? (
    <iframe
      title={footer.mapTitle}
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="h-52 w-full rounded-lg border border-border bg-muted"
    />
  ) : null;
}
