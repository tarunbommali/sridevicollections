"use client";

import { useEffect, useRef, useState } from "react";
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

export function useCartValidation(body: string | null, debounceMs = 0) {
  const [attempt, setAttempt] = useState(0);
  const previousRequest = useRef<{ body: string; attempt: number }>(undefined);
  const [result, setResult] = useState<{
    body: string;
    attempt: number;
    data?: ValidatedCartResponse;
    previousData?: ValidatedCartResponse;
    error?: string;
  }>();

  useEffect(() => {
    if (!body) {
      previousRequest.current = undefined;
      return;
    }
    const previous = previousRequest.current;
    const delay = previous && previous.body !== body && previous.attempt === attempt ? debounceMs : 0;
    previousRequest.current = { body, attempt };
    const controller = new AbortController();
    async function validate(requestBody: string) {
      const timeout = AbortSignal.timeout(15_000);
      function reportError(error: string) {
        if (!controller.signal.aborted) {
          setResult((previous) => ({ body: requestBody, attempt, data: previous?.data, error }));
        }
      }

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
          reportError("Please wait a moment before trying again.");
          return;
        }
        const json = await response.json();
        if (!response.ok || !json.success) throw new Error("Validation failed");
        if (!controller.signal.aborted) {
          const data: ValidatedCartResponse = json.data;
          if (Array.isArray(data.issues) && data.issues.length === 0) {
            recentPreview = { body: requestBody, data, expiresAt: Date.now() + PREVIEW_TTL_MS };
          }
          setResult((previous) => ({ body: requestBody, attempt, data, previousData: previous?.data }));
        }
      } catch {
        reportError(
          timeout.aborted ? "Checking your cart took too long. Please try again."
            : !navigator.onLine ? "You’re offline. Reconnect and try again."
            : "We couldn’t check your cart. Please try again.",
        );
      }
    }
    const timer = delay ? window.setTimeout(() => void validate(body), delay) : undefined;
    if (!delay) void validate(body);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [attempt, body, debounceMs]);

  const current = result?.body === body && result.attempt === attempt ? result : undefined;
  return {
    validated: current?.error ? undefined : current?.data,
    lastValidated: body ? result?.data : undefined,
    previousValidated: current?.previousData,
    error: current?.error,
    loading: !!body && !current,
    retry: () => setAttempt((value) => value + 1),
  };
}
