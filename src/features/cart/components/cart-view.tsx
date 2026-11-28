"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImageIcon, LoaderCircle, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { useCart } from "@/features/cart/cart-context";
import { CartSkeleton } from "./cart-skeleton";
import { CartPurchasePanel } from "./cart-purchase-panel";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { InlineError } from "@/components/feedback/inline-error";
import { cartValidationBody, useCartValidation } from "@/features/cart/use-cart-validation";
import { formatRupees, hasMeaningfulVariant } from "@/features/cart/display";
import { getOrderPriceBreakdown } from "@/features/checkout/local-orders";
import { previewCartPrices } from "../price-preview";

export function CartView() {
  const { state, hydrated, dispatch } = useCart();
  const router = useRouter();
  const { cart: labels, catalogue } = getDictionary(useLocale());
  const [couponInput, setCouponInput] = useState("");
  const [couponRequest, setCouponRequest] = useState<string | null>(null);
  const [checkoutBody, setCheckoutBody] = useState<string | null>(null);
  const body = hydrated && state.items.length ? cartValidationBody(state.items, state.couponCode) : null;
  const { validated, lastValidated, previousValidated, error, loading, retry } = useCartValidation(body, 120);
  const checkoutRequested = body !== null && checkoutBody === body;
  const couponPending = loading && couponRequest !== null && couponRequest === state.couponCode;
  // Cart validates with the pickup default. Fulfillment is selected and validated in Checkout.
  const cartIssues = validated?.issues?.filter((issue) => issue !== validated.delivery?.reason) ?? [];
  const previousLines = new Map(previousValidated?.lineDetails?.map((line) => [line.variantId, line]));
  const priceChanged = validated?.lineDetails?.some((line) => {
    const previous = previousLines.get(line.variantId);
    return previous && (previous.effectiveUnitPrice !== line.effectiveUnitPrice ||
      previous.originalUnitPrice !== line.originalUnitPrice || previous.sellingUnitPrice !== line.sellingUnitPrice);
  }) ?? false;
  const readyForCheckout = !!validated && cartIssues.length === 0 && !priceChanged;

  useEffect(() => {
    if (checkoutRequested && readyForCheckout) router.push("/checkout");
  }, [checkoutRequested, readyForCheckout, router]);

  function updateCart(action: Parameters<typeof dispatch>[0]) {
    setCheckoutBody(null);
    setCouponRequest(null);
    dispatch(action);
  }

  useEffect(() => {
    if (validated?.lineDetails?.length && state.items.some((item) => !item.productId)) {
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
            href="/shop"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            {labels.browseCatalogue}
          </Link>
        }
      />
    );
  }

  const quantities = new Map(state.items.map(({ variantId, quantity }) => [variantId, quantity]));
  const hasKnownItems = Boolean(lastValidated?.lineDetails?.some((line) => quantities.has(line.variantId)));
  const previewBase = hasKnownItems ? lastValidated : undefined;
  const displayed = validated ?? (previewBase ? previewCartPrices(previewBase, state.items, state.couponCode) : null);
  const breakdown = displayed ? getOrderPriceBreakdown(displayed) : null;

  return (
    <div className="space-y-4">
      {error && <InlineError><p>{error}</p><Button type="button" variant="outline" className="mt-2" onClick={() => {
        setCheckoutBody(null);
        setCouponRequest(null);
        retry();
      }}>Try again</Button></InlineError>}
      {priceChanged && <p role="status" className="rounded-lg bg-muted p-3 text-sm text-foreground">{labels.priceChanged}</p>}
      {loading && !displayed && <CartSkeleton />}
      {loading && displayed && (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-muted/70 px-3 py-2 text-xs font-medium text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 text-primary motion-safe:animate-spin" />
          <span>Updating cart prices and stock...</span>
        </p>
      )}
      {cartIssues.length > 0 ? (
        <div
          role="alert"
          className="space-y-1 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {cartIssues.map((issue, idx) => (
            <p key={idx}>{issue}</p>
          ))}
        </div>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-6">
        <div>
        {displayed && <div className="divide-y divide-border rounded-xl border border-border bg-card">
          {(displayed?.lineDetails ?? []).map((line) => {
            const quantity = quantities.get(line.variantId);
            if (quantity === undefined) return null;

            const productHref = line.productSlug ? `/products/${encodeURIComponent(line.productSlug)}` : null;
            const referencePrice = Math.max(line.originalUnitPrice ?? 0, line.sellingUnitPrice);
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
                  {hasMeaningfulVariant(line.variantName) && <p className="text-xs text-muted-foreground">{line.variantName}</p>}
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm tabular-nums">
                    <span className="font-semibold text-primary">{formatRupees(line.effectiveUnitPrice)}</span>
                    {referencePrice > line.effectiveUnitPrice && <s className="text-muted-foreground">{formatRupees(referencePrice)}</s>}
                    {line.discountPercent > 0 && <span className="rounded-md bg-accent px-1.5 py-0.5 text-xs font-medium text-primary">
                      {catalogue.discountPercent.replace("{percent}", String(line.discountPercent))}
                    </span>}
                  </div>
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

                <div className="flex w-full flex-wrap items-center gap-1 md:w-auto">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={labels.decreaseQuantity.replace("{name}", line.productName)}
                    className="min-h-11 min-w-11 rounded-lg"
                    disabled={quantity <= 1}
                    onClick={() =>
                      updateCart({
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
                    aria-label={labels.increaseQuantity.replace("{name}", line.productName)}
                    className="min-h-11 min-w-11 rounded-lg"
                    disabled={quantity >= Math.min(999, line.availableStock ?? 999)}
                    onClick={() =>
                      updateCart({
                        type: "SET_QUANTITY",
                        variantId: line.variantId,
                        quantity: quantity + 1,
                      })
                    }
                  >
                    +
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="rounded-lg text-muted-foreground"
                    aria-label={`${catalogue.removeCartItem} ${line.productName}`} onClick={() => updateCart({ type: "REMOVE_ITEM", variantId: line.variantId })}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                  <div className="ml-auto text-right tabular-nums md:ml-2">
                    <span className="block text-xs text-muted-foreground">{labels.itemTotal}</span>
                    <strong className="text-primary">{formatRupees(line.lineSubtotal ?? line.lineTotal)}</strong>
                  </div>
                </div>
              </div>
            );
          })}
          {(lastValidated?.unavailableLines ?? []).map(({ variantId, name }) => quantities.has(variantId) && (
            <div key={variantId} className="flex flex-wrap items-center justify-between gap-2 p-3 md:p-4">
              <p className="text-sm text-muted-foreground">{name ?? catalogue.unavailableCartItem}</p>
              <Button type="button" variant="outline" aria-label={`${catalogue.removeCartItem} ${name ?? catalogue.unavailableCartItem}`}
                onClick={() => updateCart({ type: "REMOVE_ITEM", variantId })}>
                {catalogue.removeCartItem}
              </Button>
            </div>
          ))}
        </div>}
        </div>

        <div className="min-w-0 space-y-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!couponInput || couponPending) return;
              updateCart({ type: "SET_COUPON", couponCode: couponInput });
              setCouponRequest(couponInput);
              if (couponInput === state.couponCode) retry();
            }}
            className="space-y-1.5"
          >
            <label htmlFor="cart-coupon" className="block text-sm font-medium">{labels.couponCode}</label>
            <div className="flex flex-wrap gap-2">
              <input id="cart-coupon" value={couponInput} maxLength={32}
                onChange={(event) => setCouponInput(event.target.value.replace(/\s+/g, "").toUpperCase())}
                placeholder={labels.couponPlaceholder}
                className="min-h-11 min-w-24 flex-1 rounded-lg border border-border bg-card px-3 text-[16px]" />
              <Button type="submit" variant="outline" disabled={!couponInput || couponPending} aria-busy={couponPending}
                className="rounded-lg normal-case tracking-normal">
                {couponPending && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
                {labels.applyCoupon}
              </Button>
              {state.couponCode && <Button type="button" variant="ghost" size="icon"
                className="rounded-lg" aria-label={labels.removeCoupon}
                onClick={() => { setCouponInput(""); updateCart({ type: "SET_COUPON", couponCode: null }); }}>
                <Trash2 aria-hidden="true" />
              </Button>}
            </div>
          </form>

          {displayed && breakdown && (
            <div className="md:rounded-xl md:border md:border-border md:bg-card md:p-4">
              <section aria-labelledby="cart-price-details" className="space-y-3 text-sm max-md:rounded-xl max-md:border max-md:border-border max-md:bg-card max-md:p-4">
                <h2 id="cart-price-details" tabIndex={-1} className="scroll-mt-28 text-base font-semibold">{labels.priceDetails}</h2>
                <dl className="space-y-2">
                  {breakdown.totalMrp !== null && <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{labels.totalMrp}</dt><dd>{formatRupees(breakdown.totalMrp)}</dd>
                  </div>}
                  {breakdown.productDiscount > 0 && <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{labels.productDiscount}</dt><dd className="text-success-text">−{formatRupees(breakdown.productDiscount)}</dd>
                  </div>}
                  {breakdown.couponDiscount > 0 && <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{labels.couponDiscount} ({breakdown.couponCode})</dt><dd className="text-success-text">−{formatRupees(breakdown.couponDiscount)}</dd>
                  </div>}
                  <div className="flex justify-between gap-2 border-t border-border pt-2 text-base font-semibold">
                    <dt>{labels.subtotal}</dt><dd>{formatRupees(displayed.pricing.finalSubtotal)}</dd>
                  </div>
                  {breakdown.totalSavings > 0 && <div className="flex justify-between gap-2 font-medium text-success-text">
                    <dt>{labels.totalSavings}</dt><dd>{formatRupees(breakdown.totalSavings)}</dd>
                  </div>}
                </dl>
                <p className="text-xs text-muted-foreground">{labels.deliveryHint}</p>
              </section>
              <CartPurchasePanel subtotal={displayed.pricing.finalSubtotal} savings={breakdown.totalSavings}
                checking={checkoutRequested && (loading || readyForCheckout)}
                blocked={Boolean(error || cartIssues.length)}
                onCheckout={() => { setCheckoutBody(body); retry(); }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
