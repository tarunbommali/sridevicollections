"use client";

import { createContext, useEffect, useState, type ReactNode } from "react";
import type { WebsiteShareOffer } from "../website-share";

export const WebsiteShareOfferContext = createContext<WebsiteShareOffer | null>(null);

export function WebsiteShareOfferProvider({ children }: { children: ReactNode }) {
  const [offer, setOffer] = useState<WebsiteShareOffer | null>(null);

  useEffect(() => {
    let pending: AbortController | undefined;

    async function refresh() {
      if (document.hidden) return;
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      try {
        const response = await fetch("/api/v1/website-share", { cache: "no-store", signal: controller.signal });
        const result = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setOffer(result?.success ? result.data.offer : null);
      } catch {
        if (!controller.signal.aborted) setOffer(null);
      }
    }

    void refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      pending?.abort();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return <WebsiteShareOfferContext.Provider value={offer}>{children}</WebsiteShareOfferContext.Provider>;
}
