"use client";

import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { useCart } from "@/features/cart/cart-context";
import { CartSkeleton } from "./cart-skeleton";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import type { ValidatedCartResponse } from "@/features/checkout/service";

export function CartView() {
  const { state, hydrated, dispatch } = useCart();
  const { shopping, catalogue } = getDictionary(useLocale());
  const [couponInput, setCouponInput] = useState("");
  const [validated, setValidated] = useState<ValidatedCartResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!hydrated || state.items.length === 0) {
      return;
    }

    let cancelled = false;
    fetch("/api/v1/cart/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: state.items,
        couponCode: state.couponCode,
        fulfillment: "pickup",
      }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && json.success) {
          const result = json.data as ValidatedCartResponse;
          setValidated(result);
          if (state.items.some((item) => !item.productId)) {
            dispatch({ type: "SET_PRODUCT_IDS", items: result.lineDetails });
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [state.items, state.couponCode, hydrated, dispatch]);

  if (!hydrated) {
    return <CartSkeleton />;
  }

  if (state.items.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        description="Browse our catalogue to add items to your WhatsApp order request."
        action={
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Browse Catalogue
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {validated?.issues && validated.issues.length > 0 ? (
        <div
          role="alert"
          className="space-y-1 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {validated.issues.map((issue, idx) => (
            <p key={idx}>{issue}</p>
          ))}
        </div>
      ) : null}

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {(validated?.lineDetails ?? []).map((line) => (
          <div
            key={line.variantId}
            className="flex flex-wrap items-center justify-between gap-2 p-3 md:gap-4 md:p-4"
          >
            <div className="flex min-w-0 flex-1 basis-full items-start gap-3 md:basis-56">
              <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted text-muted-foreground">
                {line.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={line.thumbnailUrl} alt="" width={64} height={64}
                    loading="lazy" decoding="async" className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon aria-hidden="true" className="size-5" />
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="break-words font-semibold text-foreground">{line.productName}</p>
                <p className="text-xs text-muted-foreground">{line.variantName}</p>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm tabular-nums">
                  {line.originalUnitPrice !== null && line.originalUnitPrice > line.sellingUnitPrice && (
                    <span className="text-muted-foreground">MRP <s>₹{line.originalUnitPrice}</s></span>
                  )}
                  <span className="font-medium">Selling price ₹{line.sellingUnitPrice} each</span>
                  {line.effectiveUnitPrice < line.sellingUnitPrice && (
                    <span className="font-semibold text-primary">Offer price ₹{line.effectiveUnitPrice} each</span>
                  )}
                </div>
                {line.savingsAmount > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="rounded-md bg-accent px-2 py-1 font-medium text-primary">
                      Save ₹{line.savingsAmount}{line.discountPercent > 0 ? ` · ${line.discountPercent}% off` : ""}
                    </span>
                    {line.automaticDiscountName && line.effectiveUnitPrice < line.sellingUnitPrice && (
                      <span className="text-muted-foreground">{line.automaticDiscountName}</span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Decrease quantity of ${line.productName}`}
                className="max-md:min-h-11 max-md:min-w-11"
                onClick={() =>
                  dispatch({
                    type: "SET_QUANTITY",
                    variantId: line.variantId,
                    quantity: line.quantity - 1,
                  })
                }
              >
                -
              </Button>
              <span className="w-8 text-center text-sm font-medium">
                {line.quantity}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Increase quantity of ${line.productName}`}
                className="max-md:min-h-11 max-md:min-w-11"
                onClick={() =>
                  dispatch({
                    type: "SET_QUANTITY",
                    variantId: line.variantId,
                    quantity: line.quantity + 1,
                  })
                }
              >
                +
              </Button>
              <span className="ml-2 min-w-16 text-right font-semibold tabular-nums">
                ₹{line.lineTotal}
              </span>
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          dispatch({ type: "SET_COUPON", couponCode: couponInput });
        }}
        className="flex gap-2"
      >
        <input
          value={couponInput}
          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
          placeholder="Enter coupon code"
          aria-label="Coupon code"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-white px-3 font-mono text-sm uppercase"
        />
        <Button type="submit" variant="outline">
          Apply
        </Button>
        {state.couponCode ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setCouponInput("");
              dispatch({ type: "SET_COUPON", couponCode: null });
            }}
          >
            Clear
          </Button>
        ) : null}
      </form>

      {validated ? (
        <div className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal after offers</span>
            <span>₹{validated.pricing.subtotalAfterAutomaticDiscount}</span>
          </div>
          {validated.pricing.couponDiscountTotal > 0 ? (
            <div className="flex justify-between text-emerald-700">
              <span>Coupon ({validated.pricing.couponCode})</span>
              <span>-₹{validated.pricing.couponDiscountTotal}</span>
            </div>
          ) : null}
          {validated.totalSavings > 0 && (
            <div className="flex justify-between font-medium text-primary">
              <span>Total savings</span>
              <span>₹{validated.totalSavings}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
            <span>Estimated Subtotal</span>
            <span>₹{validated.pricing.finalSubtotal}</span>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          className="max-md:min-h-11"
          onClick={() => dispatch({ type: "CLEAR" })}
        >
          Clear Cart
        </Button>

        <div className="fixed inset-x-0 bottom-[var(--mobile-nav-height)] z-10 flex w-full items-center justify-between gap-2 border-t border-border bg-card p-2 md:static md:w-auto md:border-none md:bg-transparent md:p-0">
        {validated && <div className="min-w-0 text-xs md:hidden">
          <span className="block text-muted-foreground">{shopping.total}</span>
          <strong className="text-base text-primary">₹{validated.pricing.finalSubtotal}</strong>
        </div>}
        <Link
          href="/checkout"
          className={`ml-auto inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-3 py-2 text-center text-sm font-medium text-primary-foreground md:px-6 ${
            loading ? "pointer-events-none opacity-60" : ""
          }`}
        >
          <span className="md:hidden">{catalogue.checkout}</span>
          <span className="hidden md:inline">Proceed to Checkout</span>
        </Link>
        </div>
        <div className="h-16 w-full md:hidden" aria-hidden="true" />
      </div>
    </div>
  );
}
