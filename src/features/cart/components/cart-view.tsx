"use client";

import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { useCart } from "@/features/cart/cart-context";
import { CartSkeleton } from "./cart-skeleton";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { InlineError } from "@/components/feedback/inline-error";
import { cartValidationBody, useCartValidation } from "@/features/cart/use-cart-validation";

export function CartView() {
  const { state, hydrated, dispatch } = useCart();
  const { shopping, catalogue } = getDictionary(useLocale());
  const [couponInput, setCouponInput] = useState("");
  const { validated, lastValidated, error, loading, retry } = useCartValidation(
    hydrated && state.items.length ? cartValidationBody(state.items, state.couponCode) : null,
    180,
  );

  useEffect(() => {
    if (validated && state.items.some((item) => !item.productId)) {
      dispatch({ type: "SET_PRODUCT_IDS", items: validated.lineDetails });
    }
  }, [state.items, validated, dispatch]);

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
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Browse Catalogue
          </Link>
        }
      />
    );
  }

  const quantities = new Map(state.items.map(({ variantId, quantity }) => [variantId, quantity]));
  const totalsStatus = loading ? catalogue.updatingTotals : error ? catalogue.lastCheckedSubtotal : undefined;

  return (
    <div className="space-y-6">
      {error && <InlineError><p>{error}</p><Button type="button" variant="outline" className="mt-2" onClick={retry}>Try again</Button></InlineError>}
      {loading && !lastValidated && <CartSkeleton />}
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

      {lastValidated && <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {lastValidated.lineDetails.map((line) => {
          const quantity = quantities.get(line.variantId);
          if (quantity === undefined) return null;

          const productHref = line.productSlug ? `/products/${encodeURIComponent(line.productSlug)}` : null;
          const infoClassName = "flex min-w-0 flex-1 basis-full items-start gap-3 md:basis-56";
          const productInfo = (
            <>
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
                <p className="break-words font-semibold text-foreground group-hover:underline">{line.productName}</p>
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
            </>
          );

          return (
            <div
              key={line.variantId}
              className="flex flex-wrap items-center justify-between gap-2 p-3 md:gap-4 md:p-4"
            >
              {productHref ? (
                <Link
                  href={productHref}
                  aria-label={line.productName}
                  className={`group rounded-lg focus-visible:outline-2 focus-visible:outline-primary ${infoClassName}`}
                >
                  {productInfo}
                </Link>
              ) : <div className={infoClassName}>{productInfo}</div>}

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
                      quantity: quantity - 1,
                    })
                  }
                >
                  -
                </Button>
                <span className="w-8 text-center text-sm font-medium">
                  {quantity}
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
                      quantity: quantity + 1,
                    })
                  }
                >
                  +
                </Button>
                <span className="ml-2 min-w-16 text-right font-semibold text-primary tabular-nums">
                  ₹{line.lineTotal}
                </span>
              </div>
            </div>
          );
        })}
        {(lastValidated.unavailableLines ?? []).map(({ variantId, name }) => quantities.has(variantId) && (
          <div key={variantId} className="flex flex-wrap items-center justify-between gap-2 p-3 md:p-4">
            <p className="text-sm text-muted-foreground">{name ?? catalogue.unavailableCartItem}</p>
            <Button type="button" variant="outline" aria-label={`${catalogue.removeCartItem} ${name ?? catalogue.unavailableCartItem}`}
              onClick={() => dispatch({ type: "REMOVE_ITEM", variantId })}>
              {catalogue.removeCartItem}
            </Button>
          </div>
        ))}
      </div>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          dispatch({ type: "SET_COUPON", couponCode: couponInput });
        }}
        className="flex gap-2"
      >
        <input
          value={couponInput}
          onChange={(e) => setCouponInput(e.target.value.replace(/\s+/g, "").toUpperCase())}
          placeholder="Enter coupon code"
          aria-label="Coupon code"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 font-mono text-sm uppercase"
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

      {lastValidated ? (
        <div className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
          <div className="flex justify-between">
            <span role="status" className="text-muted-foreground">
              {totalsStatus ?? "Subtotal after offers"}
            </span>
            <span>₹{lastValidated.pricing.subtotalAfterAutomaticDiscount}</span>
          </div>
          {lastValidated.pricing.couponDiscountTotal > 0 ? (
            <div className="flex justify-between text-success-text">
              <span>Coupon ({lastValidated.pricing.couponCode})</span>
              <span>-₹{lastValidated.pricing.couponDiscountTotal}</span>
            </div>
          ) : null}
          {lastValidated.totalSavings > 0 && (
            <div className="flex justify-between font-medium text-primary">
              <span>Total savings</span>
              <span>₹{lastValidated.totalSavings}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
            <span>Estimated Subtotal</span>
            <span>₹{lastValidated.pricing.finalSubtotal}</span>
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

        <div className="fixed inset-x-0 bottom-[var(--mobile-nav-height)] z-10 flex w-full items-center justify-between gap-2 border-t border-border bg-card px-4 py-2 md:static md:w-auto md:border-none md:bg-transparent md:p-0">
        {lastValidated && <div className="min-w-0 text-xs md:hidden">
          <span className="block text-muted-foreground">{totalsStatus ?? shopping.total}</span>
          <strong className="text-base text-primary">₹{lastValidated.pricing.finalSubtotal}</strong>
        </div>}
        {lastValidated && <Link
          href="/checkout"
          className="ml-auto inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-3 py-2 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover md:px-6"
        >
          <span className="md:hidden">{catalogue.checkout}</span>
          <span className="hidden md:inline">Proceed to Checkout</span>
        </Link>}
        </div>
        <div className="h-16 w-full md:hidden" aria-hidden="true" />
      </div>
    </div>
  );
}
