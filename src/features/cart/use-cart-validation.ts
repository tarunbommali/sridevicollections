"use client";

import { useEffect, useState } from "react";
import type { ValidatedCartResponse } from "@/features/checkout/service";

const PREVIEW_TTL_MS = 10_000;
let recentPreview: { body: string; data: ValidatedCartResponse; expiresAt: number } | undefined;

export function cartValidationBody(
  items: ReadonlyArray<{ variantId: string; quantity: number }>,
  couponCode: string | null,
  fulfillment: "pickup" | "delivery" = "pickup",
  areaId: string | null = null,
) {
  return JSON.stringify({
    items: items.map(({ variantId, quantity }) => ({ variantId, quantity })),
    couponCode,
    fulfillment,
    areaId: fulfillment === "delivery" ? areaId : null,
  });
}

export function useCartValidation(body: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ body: string; attempt: number } & (
    { data: ValidatedCartResponse; error?: never } | { data?: never; error: string }
  )>();

  useEffect(() => {
    if (!body) return;
    const controller = new AbortController();
    const timeout = AbortSignal.timeout(15_000);
    async function validate(requestBody: string) {
      if (attempt === 0 && recentPreview?.body === requestBody && recentPreview.expiresAt > Date.now()) {
        setResult({ body: requestBody, attempt, data: recentPreview.data });
        return;
      }
      try {
        const response = await fetch("/api/v1/cart/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: requestBody,
          signal: AbortSignal.any([controller.signal, timeout]),
        });
        if (response.status === 429) {
          if (!controller.signal.aborted) setResult({ body: requestBody, attempt, error: "Please wait a moment before trying again." });
          return;
        }
        const json = await response.json();
        if (!response.ok || !json.success) throw new Error("Validation failed");
        if (!controller.signal.aborted) {
          const data: ValidatedCartResponse = json.data;
          if (Array.isArray(data.issues) && data.issues.length === 0) {
            recentPreview = { body: requestBody, data, expiresAt: Date.now() + PREVIEW_TTL_MS };
          }
          setResult({ body: requestBody, attempt, data });
        }
      } catch {
        if (!controller.signal.aborted) setResult({
          body: requestBody, attempt,
          error: timeout.aborted ? "Checking your cart took too long. Please try again."
            : !navigator.onLine ? "You’re offline. Reconnect and try again."
            : "We couldn’t check your cart. Please try again.",
        });
      }
    }
    void validate(body);
    return () => controller.abort();
  }, [attempt, body]);

  const current = result?.body === body && result.attempt === attempt ? result : undefined;
  return {
    validated: current?.data,
    error: current?.error,
    loading: !!body && !current,
    retry: () => setAttempt((value) => value + 1),
  };
}
