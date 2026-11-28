"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { formatRupees } from "../display";

export function CartPurchasePanel({ subtotal, savings, onCheckout, checking, blocked }: {
  subtotal: number;
  savings: number;
  onCheckout: () => void;
  checking: boolean;
  blocked: boolean;
}) {
  const { cart: labels, catalogue, checkout } = getDictionary(useLocale());
  const panel = useRef<HTMLDivElement>(null);
  const spacer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const surface = panel.current;
    const reserve = spacer.current;
    if (!surface || !reserve) return;

    const reservePanelHeight = () => {
      reserve.style.height = `${surface.offsetHeight}px`;
    };
    reservePanelHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(reservePanelHeight);
    observer.observe(surface);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div ref={panel} role="group" aria-label={labels.purchaseSummary}
        className="mobile-purchase-action space-y-2 md:mt-3 md:border-t md:border-border md:pt-3">
        {savings > 0 && (
          <p className="rounded-lg bg-success/10 px-2 py-1.5 text-center text-sm font-medium text-success-text md:hidden">
            {labels.orderSavings.replace("{amount}", formatRupees(savings))}
          </p>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-3 md:block">
          <div className="min-w-0 md:hidden">
            <div className="leading-tight tabular-nums wrap-anywhere">
              {savings > 0 && <>
                <span className="sr-only">{labels.beforeSavings}</span>
                <s className="block text-xs text-muted-foreground">{formatRupees(subtotal + savings)}</s>
              </>}
              <div role="group" aria-label={labels.subtotal}>
                <strong className="block text-xl font-semibold">{formatRupees(subtotal)}</strong>
              </div>
            </div>
          </div>
          <button type="button" onClick={onCheckout} disabled={checking || blocked} aria-busy={checking} aria-label={catalogue.checkout}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-center text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-65">
            {checking && <><LoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" /><span className="sr-only">{checkout.checkingCart}</span></>}
            {catalogue.checkout}
          </button>
        </div>
      </div>
      <div ref={spacer} aria-hidden="true" className="h-32 md:hidden" />
    </>
  );
}
