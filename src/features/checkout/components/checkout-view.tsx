"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineError } from "@/components/feedback/inline-error";
import { useCart } from "@/features/cart/cart-context";
import { cartValidationBody, useCartValidation } from "@/features/cart/use-cart-validation";
import { useOrderConfirmation } from "./order-confirmation";
import { getOrderPriceBreakdown } from "@/features/checkout/local-orders";
import type { DeliveryZoneRow } from "@/features/delivery/service";
import type { ValidatedCartResponse } from "@/features/checkout/service";

interface CheckoutViewProps {
  zones: DeliveryZoneRow[];
  pickupEnabled: boolean;
  homeDeliveryEnabled: boolean;
  orderingEnabled: boolean;
}

export function CheckoutView({
  zones,
  pickupEnabled,
  homeDeliveryEnabled,
  orderingEnabled,
}: CheckoutViewProps) {
  const { state, hydrated, dispatch } = useCart();
  const { checkout: labels } = getDictionary(useLocale());
  const orderConfirmation = useOrderConfirmation();
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">(
    pickupEnabled ? "pickup" : "delivery",
  );
  const [areaId, setAreaId] = useState(zones[0]?.id ?? "");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [notes, setNotes] = useState("");
  const [language, setLanguage] = useState<"en" | "te">("en");
  const [couponInput, setCouponInput] = useState("");
  const validationBody = hydrated && orderingEnabled && state.items.length
    ? cartValidationBody(state.items, state.couponCode, fulfillment, areaId || null)
    : null;
  const validation = useCartValidation(validationBody);
  const [review, setReview] = useState<{ body: string | null; data: ValidatedCartResponse }>();
  const validated = review && review.body === validationBody ? review.data : validation.validated;
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const requestInFlight = useRef(false);
  const pricing = validated?.pricing;
  const breakdown = validated ? getOrderPriceBreakdown(validated) : null;
  const deliveryKnown = !!validated && (fulfillment === "pickup" || validated.delivery.eligible);
  const otherIssues = validated?.issues.filter((issue) => issue !== pricing?.couponError) ?? [];
  const pending = orderConfirmation.pending;
  const submitLabel = pending ? labels.reviewConfirmation : submitting ? labels.preparing : labels.sendOrder;

  function changeCoupon(couponCode: string | null) {
    setReview(undefined);
    setError(null);
    dispatch({ type: "SET_COUPON", couponCode });
  }

  if (!hydrated) {
    return <p className="text-sm text-muted-foreground">Loading checkout...</p>;
  }

  if (!orderingEnabled) {
    return (
      <EmptyState
        title="Ordering is temporarily paused"
        description="The store catalogue is open for browsing, but WhatsApp ordering is currently paused."
        action={
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Back to Catalogue
          </Link>
        }
      />
    );
  }

  if (state.items.length === 0) {
    return (
      <EmptyState
        title="No items in cart"
        description="Add products before checking out."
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

  async function handleCheckout(event: React.FormEvent) {
    event.preventDefault();
    if (orderConfirmation.pending) {
      orderConfirmation.resume();
      return;
    }
    if (requestInFlight.current || !validated || validated.issues.length) return;
    requestInFlight.current = true;
    setError(null);
    setSubmitting(true);

    const timeout = AbortSignal.timeout(15_000);
    try {
      const res = await fetch("/api/v1/checkout/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: timeout,
        body: JSON.stringify({
          items: state.items,
          couponCode: state.couponCode,
          fulfillment,
          areaId: fulfillment === "delivery" ? areaId || null : null,
          phone,
          name: name.trim() || null,
          address: fulfillment === "delivery" ? address : null,
          landmark: landmark.trim() || null,
          notes: notes.trim() || null,
          language,
          acknowledgedTotal: validated?.grandTotal,
          acknowledgedQuote: validated?.quoteFingerprint,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.code === "CONFIG_ERROR" || json.error?.code === "ORDERING_DISABLED"
          ? "WhatsApp ordering is temporarily unavailable."
          : res.status === 429 ? "Please wait a moment before trying again."
          : res.status >= 500 ? "We couldn’t prepare your order. Please try again."
          : json.error?.message ?? "Please check your checkout details and try again.");
        return;
      }

      if (json.data.requiresReview) {
        const data = json.data as ValidatedCartResponse & { reviewReason?: string };
        const quoteChanged = data.reviewReason === "total_changed" || data.reviewReason === "quote_changed";
        setReview({ body: validationBody, data: quoteChanged ? { ...data, issues: [] } : data });
        if (quoteChanged) {
          setError(data.issues[0] ?? "Please review the updated total and try again.");
        }
        return;
      }

      orderConfirmation.begin({ ...json.data, language });
    } catch {
      setError(timeout.aborted ? "Preparing your order took too long. Please try again."
        : navigator.onLine ? "We couldn’t prepare your order. Please try again." : "You’re offline. Reconnect and try again.");
    } finally {
      requestInFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleCheckout} className="space-y-6">
      {validation.error && <InlineError><p>{validation.error}</p>
        <Button type="button" variant="outline" className="mt-2" onClick={() => { setReview(undefined); validation.retry(); }}>Try again</Button>
      </InlineError>}

      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold text-foreground">
          1. Fulfillment Option
        </h2>
        <div className="flex flex-wrap gap-3">
          {pickupEnabled ? (
            <Button
              type="button"
              variant={fulfillment === "pickup" ? "default" : "outline"}
              onClick={() => setFulfillment("pickup")}
            >
              Store Pickup (Free)
            </Button>
          ) : null}
          {homeDeliveryEnabled ? (
            <Button
              type="button"
              variant={fulfillment === "delivery" ? "default" : "outline"}
              onClick={() => setFulfillment("delivery")}
            >
              Home Delivery
            </Button>
          ) : null}
        </div>

        {fulfillment === "delivery" ? (
          <div className="pt-2">
            <label
              htmlFor="chk-area"
              className="block text-sm font-medium text-foreground"
            >
              Delivery Area
            </label>
            <select
              id="chk-area"
              value={areaId}
              onChange={(e) => setAreaId(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            >
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name} (Min ₹{zone.minimum_order_amount}, Fee ₹
                  {zone.delivery_charge})
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold text-foreground">
          2. Contact Details
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="chk-phone"
              className="block text-sm font-medium text-foreground"
            >
              WhatsApp / Mobile Number *
            </label>
            <input
              id="chk-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile number"
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="chk-name"
              className="block text-sm font-medium text-foreground"
            >
              Name (optional)
            </label>
            <input
              id="chk-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            />
          </div>
        </div>

        {fulfillment === "delivery" ? (
          <div className="space-y-3">
            <div>
              <label
                htmlFor="chk-address"
                className="block text-sm font-medium text-foreground"
              >
                Delivery Address *
              </label>
              <textarea
                id="chk-address"
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-card p-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="chk-landmark"
                className="block text-sm font-medium text-foreground"
              >
                Landmark (optional)
              </label>
              <input
                id="chk-landmark"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
              />
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="chk-notes"
              className="block text-sm font-medium text-foreground"
            >
              Order Notes (optional)
            </label>
            <input
              id="chk-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="chk-lang"
              className="block text-sm font-medium text-foreground"
            >
              Message Language
            </label>
            <select
              id="chk-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as "en" | "te")}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            >
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
            </select>
          </div>
        </div>
      </div>

      {validation.loading && <p role="status" className="text-sm text-muted-foreground">Checking your cart…</p>}
      {otherIssues.length > 0 ? <InlineError>
        {otherIssues.map((issue, index) => <p key={index}>{issue}</p>)}
        <Link href="/cart" className="mt-2 inline-block font-medium underline">Review cart</Link>
      </InlineError> : null}
      <section aria-labelledby="checkout-summary" className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm sm:p-5">
        <h2 id="checkout-summary" className="text-base font-semibold">Order summary</h2>
        {breakdown && <dl className="space-y-2">
          {breakdown.totalMrp !== null && <div className="flex justify-between gap-2"><dt>Total MRP</dt><dd>₹{breakdown.totalMrp}</dd></div>}
          {breakdown.productDiscount > 0 && <div className="flex justify-between gap-2"><dt>Product discount</dt><dd className="text-success-text">−₹{breakdown.productDiscount}</dd></div>}
          <div className="flex justify-between gap-2"><dt>Items subtotal</dt><dd>₹{breakdown.itemsSubtotal}</dd></div>
          {breakdown.couponDiscount > 0 && <div className="flex justify-between gap-2"><dt>Coupon discount ({breakdown.couponCode})</dt><dd className="text-success-text">−₹{breakdown.couponDiscount}</dd></div>}
        </dl>}
        <div className="space-y-2 border-y border-border py-3">
          <label htmlFor="checkout-coupon" className="font-medium">Have a coupon code?</label>
          <div className="flex gap-2">
            <input id="checkout-coupon" value={couponInput} maxLength={32} onChange={(event) => setCouponInput(event.target.value.replace(/\s+/g, "").toUpperCase())}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (couponInput.trim() && !submitting) changeCoupon(couponInput); } }}
              placeholder="Enter coupon code" className="min-h-11 min-w-0 flex-1 rounded-md border border-border px-3 font-mono uppercase placeholder:font-sans placeholder:normal-case" />
            <Button type="button" variant="outline" disabled={!couponInput.trim() || submitting} onClick={() => changeCoupon(couponInput)}>Apply</Button>
          </div>
          {state.couponCode && <div className="flex flex-wrap items-center gap-x-2">
            <span className="font-semibold">{pricing?.couponCode ?? state.couponCode}</span>
            <Button type="button" size="icon" variant="ghost" aria-label="Remove coupon"
              onClick={() => { setCouponInput(""); changeCoupon(null); }} disabled={submitting}><X aria-hidden="true" /></Button>
          </div>}
          {pricing?.couponError && <InlineError>{pricing.couponError}</InlineError>}
        </div>
        {validated && <dl className="space-y-2">
          <div className="flex justify-between gap-2"><dt>Delivery</dt><dd>{deliveryKnown ? `₹${validated.delivery.deliveryCharge}` : "To be confirmed"}</dd></div>
          <div className="flex justify-between gap-2 border-t border-border pt-2 text-base font-semibold">
            <dt>{deliveryKnown ? "Total" : "Total (excluding delivery)"}</dt><dd>₹{deliveryKnown ? validated.grandTotal : pricing?.finalSubtotal}</dd>
          </div>
          {validated.totalSavings > 0 && <div className="flex justify-between gap-2 rounded-md bg-success/10 px-3 py-2 font-medium text-success-text">
            <dt>Your total savings</dt><dd>₹{validated.totalSavings}</dd>
          </div>}
        </dl>}
      </section>

      <div className="space-y-2 max-md:sticky max-md:bottom-[var(--mobile-nav-height)] max-md:z-10 max-md:-mx-4 max-md:border-t max-md:border-border max-md:bg-card max-md:px-4 max-md:py-2">
        {error && <InlineError>{error}</InlineError>}
        <div role="group" aria-label={labels.actions} className="flex items-stretch gap-2 md:justify-end">
          <Link
            href="/cart"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary md:px-5"
          >
            {labels.backToCart}
          </Link>
          <Button
            type={pending ? "button" : "submit"}
            variant="whatsapp"
            className="min-w-0 rounded-lg max-md:flex-1 max-md:px-3 max-md:text-center max-md:text-sm max-md:whitespace-normal max-md:normal-case max-md:tracking-normal"
            onClick={pending ? orderConfirmation.resume : undefined}
            disabled={!pending && (submitting || !validated || validated.issues.length > 0)}
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
