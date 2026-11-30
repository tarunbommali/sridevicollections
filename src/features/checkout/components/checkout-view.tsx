"use client";

import { useRef, useState } from "react";
import { Info, MessageCircle, Plus, Store, Truck } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineError } from "@/components/feedback/inline-error";
import { useCart } from "@/features/cart/cart-context";
import { formatRupees, hasMeaningfulVariant } from "@/features/cart/display";
import { cartValidationBody, useCartValidation } from "@/features/cart/use-cart-validation";
import { previewCartPrices } from "@/features/cart/price-preview";
import { CheckoutSkeleton } from "./checkout-skeleton";
import { useOrderConfirmation } from "./order-confirmation";
import { getOrderPriceBreakdown } from "@/features/checkout/local-orders";
import { readCheckoutDraft, saveCheckoutDraft, type CheckoutDraft } from "@/features/checkout/contact-draft";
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
  const { state, hydrated } = useCart();
  const language = useLocale();
  const { checkout: labels } = getDictionary(language);
  const orderConfirmation = useOrderConfirmation();
  const [draft, setDraft] = useState<CheckoutDraft>(() => readCheckoutDraft() ?? {
    fulfillment: pickupEnabled ? "pickup" : "delivery", areaId: zones[0]?.id ?? "",
    phone: "", name: "", address: "", landmark: "", notes: "",
  });
  const { phone, name, address, landmark, notes } = draft;
  const [initiallyOpenNotes] = useState(() => Boolean(notes));
  const fulfillment = !pickupEnabled ? "delivery" : !homeDeliveryEnabled ? "pickup" : draft.fulfillment;
  const areaId = zones.some((zone) => zone.id === draft.areaId) ? draft.areaId : zones[0]?.id ?? "";
  const [invalidField, setInvalidField] = useState<"phone" | "address">();
  const phoneInput = useRef<HTMLInputElement>(null);
  const addressInput = useRef<HTMLTextAreaElement>(null);
  const checkoutItems = state.items.map((item) => ({
    ...item,
    giftPackQuantity: Math.min(item.quantity, draft.giftPacks?.[item.variantId] ?? 0),
  }));
  const validationBody = hydrated && orderingEnabled && state.items.length
    ? cartValidationBody(checkoutItems, state.couponCode, fulfillment, areaId || null)
    : null;
  const validation = useCartValidation(validationBody);
  const [review, setReview] = useState<{ body: string | null; data: ValidatedCartResponse }>();
  const validated = review && review.body === validationBody ? review.data : validation.validated;
  const quantities = new Map(state.items.map(({ variantId, quantity }) => [variantId, quantity]));
  const hasKnownItems = Boolean(validation.lastValidated?.lineDetails?.some((line) => quantities.has(line.variantId)));
  const preview = !validated && hasKnownItems && validation.lastValidated
    ? previewCartPrices(validation.lastValidated, state.items, state.couponCode)
    : null;
  const displayedSummary = validated ?? preview;
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const requestInFlight = useRef(false);
  const pricing = displayedSummary?.pricing;
  const breakdown = displayedSummary ? getOrderPriceBreakdown(displayedSummary) : null;
  const deliveryKnown = !!validated && (fulfillment === "pickup" || validated.delivery.eligible);
  const issues = validated?.issues ?? [];
  const pending = orderConfirmation.pending;
  const submitLabel = pending ? labels.reviewConfirmation : submitting ? labels.preparing : labels.sendOrder;
  const packingQuote = validated ?? validation.lastValidated;
  const packingLines = (packingQuote?.lineDetails ?? []).flatMap((line) => {
    const item = checkoutItems.find(({ variantId }) => variantId === line.variantId);
    return item && (line.giftPackingEligible || item.giftPackQuantity) ? [{ line, item }] : [];
  });
  const packCount = validated?.giftPacking?.packCount
    ?? packingLines.reduce((sum, { line, item }) => sum + (line.giftPackingEligible ? item.giftPackQuantity : 0), 0);
  const packingUnitPrice = packingQuote?.giftPacking?.unitPrice ?? 0;
  const packingCharge = validated?.giftPacking?.charge ?? packCount * packingUnitPrice;
  const total = deliveryKnown ? validated.grandTotal : pricing && pricing.finalSubtotal + packingCharge;
  const itemCount = state.items.reduce((count, item) => count + item.quantity, 0);

  function changeField<K extends keyof CheckoutDraft>(field: K, value: CheckoutDraft[K]) {
    const next = { ...draft, [field]: value };
    setDraft(next);
    saveCheckoutDraft(next);
    if (field === invalidField) setInvalidField(undefined);
  }

  function changeGiftPacks(variantId: string, quantity: number) {
    const next = Object.fromEntries(checkoutItems.flatMap((item) => {
      const packs = item.variantId === variantId ? quantity : item.giftPackQuantity;
      return packs ? [[item.variantId, packs]] : [];
    }));
    changeField("giftPacks", next);
  }

  if (!hydrated) {
    return <CheckoutSkeleton />;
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
    if (!/^\d{10}$/.test(phone)) {
      setInvalidField("phone");
      phoneInput.current?.focus();
      return;
    }
    if (fulfillment === "delivery" && address.trim().length < 5) {
      setInvalidField("address");
      addressInput.current?.focus();
      return;
    }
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
          items: checkoutItems,
          couponCode: state.couponCode,
          fulfillment,
          areaId: fulfillment === "delivery" ? areaId || null : null,
          phone: `+91${phone}`,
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

  const inputClass = "mt-1.5 min-h-12 w-full rounded-lg border border-border bg-card px-3 text-[16px]";
  const fieldClass = "block text-sm font-medium text-muted-foreground";
  const methods = (["pickup", "delivery"] as const).filter((method) => method === "pickup" ? pickupEnabled : homeDeliveryEnabled);

  return (
    <form onSubmit={handleCheckout} noValidate className="grid items-start gap-4 max-md:pb-20 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:gap-x-8">
      <div className="min-w-0 space-y-4">
        {validation.error && <InlineError><p>{validation.error}</p>
          <Button type="button" variant="outline" className="mt-2 rounded-lg normal-case tracking-normal" onClick={() => { setReview(undefined); validation.retry(); }}>{labels.tryAgain}</Button>
        </InlineError>}

        <section aria-labelledby="checkout-methods" className="space-y-2">
          <h2 id="checkout-methods" className="text-base font-semibold">{labels.pickupDelivery}</h2>
          <div className="space-y-2" role={methods.length > 1 ? "radiogroup" : undefined} aria-labelledby={methods.length > 1 ? "checkout-methods" : undefined}>
            {methods.map((method) => {
              const pickup = method === "pickup";
              const Icon = pickup ? Store : Truck;
              const selected = fulfillment === method;
              const content = <>
                <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{pickup ? labels.storePickup : labels.homeDelivery}</span>
                  <span className="block text-sm text-muted-foreground">{pickup ? labels.pickupDescription : labels.deliveryDescription}</span>
                </span>
                {pickup && <span className="text-sm font-medium text-success-text">{labels.free}</span>}
              </>;
              const rowClass = "flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5";
              return methods.length === 1 ? <div key={method} className={rowClass + " border-border"}>{content}</div> : (
                <label key={method} className={rowClass + (selected ? " cursor-pointer border-primary" : " cursor-pointer border-border")}>
                  <input type="radio" name="checkout-fulfillment" value={method} checked={selected}
                    onChange={() => changeField("fulfillment", method)} className="size-4 shrink-0 accent-primary" />
                  {content}
                </label>
              );
            })}
          </div>
          {fulfillment === "delivery" && (
            <div>
              <label htmlFor="chk-area" className={fieldClass}>{labels.deliveryArea}</label>
              <select id="chk-area" value={areaId} onChange={(event) => changeField("areaId", event.target.value)} className={inputClass}>
                {zones.length === 0 && <option value="">{labels.noDeliveryAreas}</option>}
                {zones.map((zone) => <option key={zone.id} value={zone.id}>
                  {zone.name} ({labels.zoneMinimum} ₹{zone.minimum_order_amount}, {labels.zoneFee} ₹{zone.delivery_charge})
                </option>)}
              </select>
            </div>
          )}
        </section>

        <section aria-labelledby="checkout-contact" className="space-y-3">
          <h2 id="checkout-contact" className="text-base font-semibold">{labels.contactDetails}</h2>
          <div>
            <label htmlFor="chk-phone" className={fieldClass}>{labels.mobileNumber} *</label>
            <div className="mt-1.5 flex min-h-12 items-center rounded-lg border border-border bg-card focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary">
              <span id="checkout-country-code" className="shrink-0 border-r border-border px-2.5 text-sm text-muted-foreground">+91</span>
              <input ref={phoneInput} id="chk-phone" type="tel" inputMode="numeric" autoComplete="tel-national"
                required maxLength={32} value={phone} placeholder={labels.phonePlaceholder}
                aria-invalid={invalidField === "phone"} aria-describedby={invalidField === "phone" ? "checkout-country-code chk-phone-error" : "checkout-country-code chk-phone-hint"}
                className="min-h-11 min-w-0 flex-1 bg-transparent px-2.5 text-[16px] focus-visible:outline-none!"
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, "");
                  changeField("phone", digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits);
                }} />
            </div>
            {invalidField === "phone" ? (
              <p id="chk-phone-error" role="alert" className="mt-1 text-sm text-destructive">{labels.invalidPhone}</p>
            ) : <p id="chk-phone-hint" className="mt-1 text-sm text-muted-foreground">{labels.phoneHint}</p>}
          </div>
          <div>
            <label htmlFor="chk-name" className={fieldClass}>{labels.optionalName}</label>
            <input id="chk-name" autoComplete="name" maxLength={80} value={name} placeholder={labels.namePlaceholder}
              onChange={(event) => changeField("name", event.target.value)} className={inputClass} />
          </div>
          {fulfillment === "delivery" && <>
            <div>
              <label htmlFor="chk-address" className={fieldClass}>{labels.address} *</label>
              <textarea ref={addressInput} id="chk-address" autoComplete="street-address" required rows={2} maxLength={300} value={address}
                aria-invalid={invalidField === "address"} aria-describedby={invalidField === "address" ? "chk-address-error" : undefined}
                onChange={(event) => changeField("address", event.target.value)} className={inputClass + " py-2"} />
              {invalidField === "address" && <p id="chk-address-error" role="alert" className="mt-1 text-sm text-destructive">{labels.invalidAddress}</p>}
            </div>
            <div>
              <label htmlFor="chk-landmark" className={fieldClass}>{labels.landmark}</label>
              <input id="chk-landmark" maxLength={120} value={landmark} onChange={(event) => changeField("landmark", event.target.value)} className={inputClass} />
            </div>
          </>}
          <details open={initiallyOpenNotes}>
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
              <Plus aria-hidden="true" className="size-4" />
              {labels.addNotes}
            </summary>
            <label htmlFor="chk-notes" className="sr-only">{labels.addNotes}</label>
            <textarea id="chk-notes" rows={2} maxLength={300} value={notes} onChange={(event) => changeField("notes", event.target.value)} className={inputClass + " py-2"} />
          </details>
        </section>
        {packingQuote?.giftPacking && packingLines.length > 0 && (
          <fieldset disabled={submitting || Boolean(pending)} className="space-y-2">
            <legend className="text-base font-semibold">{labels.giftPacking}</legend>
            <p className="text-sm text-muted-foreground">
              {packingUnitPrice ? labels.giftPackingPerPack.replace("{price}", formatRupees(packingUnitPrice)) : labels.giftPackingFree}
            </p>
            <p id="gift-packing-hint" className="text-sm text-muted-foreground">{labels.giftPackingHint}</p>
            <ul className="divide-y divide-border rounded-lg border border-border bg-card px-3">
              {packingLines.map(({ line, item }) => {
                const itemName = hasMeaningfulVariant(line.variantName)
                  ? `${line.productName} (${line.variantName})` : line.productName;
                return <li key={line.variantId} className="py-2">
                  {line.giftPackingEligible ? (
                    <label className="flex items-center justify-between gap-3 text-sm font-medium">
                      <span className="min-w-0 wrap-anywhere">{itemName}</span>
                      <input type="number" inputMode="numeric" min={0} max={item.quantity} step={1}
                        aria-label={labels.giftPackingQuantity.replace("{item}", itemName)}
                        aria-describedby="gift-packing-hint" value={item.giftPackQuantity || ""} placeholder="0"
                        className="min-h-11 w-20 shrink-0 rounded-lg border border-border bg-card px-2.5 text-[16px]"
                        onChange={(event) => {
                          const value = event.target.valueAsNumber;
                          changeGiftPacks(line.variantId, Number.isFinite(value)
                            ? Math.min(item.quantity, Math.max(0, Math.trunc(value))) : 0);
                        }} />
                    </label>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span>{itemName}</span>
                      <Button type="button" variant="outline" onClick={() => changeGiftPacks(line.variantId, 0)}>
                        {labels.removeGiftPacking}
                      </Button>
                    </div>
                  )}
                </li>;
              })}
            </ul>
          </fieldset>
        )}
      </div>

      <div className="grid min-w-0 gap-3">
        <section aria-labelledby="checkout-summary" className="space-y-3 border-t border-border pt-4 text-sm md:rounded-lg md:border md:bg-card md:p-4">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <h2 id="checkout-summary" className="text-base font-semibold">{labels.summary}</h2>
            <Link href="/cart" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">{labels.editCart}</Link>
          </div>
          {validation.loading && !displayedSummary && (
            <div role="status" className="space-y-3 py-1">
              <span className="sr-only">{labels.checkingCart}</span>
              <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                <div className="space-y-1.5">
                  <Shimmer className="h-4 w-44 rounded" />
                  <Shimmer className="h-3.5 w-20 rounded" />
                </div>
                <Shimmer className="h-4 w-14 rounded" />
              </div>
              <div className="flex justify-between">
                <Shimmer className="h-4 w-20 rounded" />
                <Shimmer className="h-4 w-14 rounded" />
              </div>
              <div className="flex justify-between border-t border-border pt-3">
                <Shimmer className="h-5 w-16 rounded" />
                <Shimmer className="h-5 w-20 rounded" />
              </div>
            </div>
          )}
          {issues.length > 0 && <InlineError>
            {issues.map((issue, index) => <p key={index}>{issue}</p>)}
          </InlineError>}
          {!!displayedSummary?.lineDetails?.length && <ul className="divide-y divide-border border-b border-border">
            {displayedSummary.lineDetails.map((line) => (
              <li key={line.variantId} className="flex justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-medium wrap-anywhere">{line.productName}</p>
                  {hasMeaningfulVariant(line.variantName) && <p className="text-xs text-muted-foreground">{line.variantName}</p>}
                  <p className="text-xs text-muted-foreground">{line.quantity} × {formatRupees(line.effectiveUnitPrice)}</p>
                </div>
                <span className="shrink-0">{formatRupees(line.lineSubtotal ?? line.lineTotal)}</span>
              </li>
            ))}
          </ul>}
          {breakdown && <dl className="space-y-2">
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">{(itemCount === 1 ? labels.itemCountOne : labels.itemCountMany).replace("{count}", String(itemCount))}</dt>
              <dd className="shrink-0">{formatRupees(breakdown.itemsSubtotal)}</dd>
            </div>
            {breakdown.couponDiscount > 0 && <div className="flex justify-between gap-2"><dt className="text-muted-foreground">{labels.couponDiscount} ({breakdown.couponCode})</dt><dd className="shrink-0 text-success-text">−{formatRupees(breakdown.couponDiscount)}</dd></div>}
            {packCount > 0 && <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">{(packCount === 1 ? labels.giftPackingSummaryOne : labels.giftPackingSummaryMany).replace("{count}", String(packCount))}</dt>
              <dd className="shrink-0">{packingCharge ? formatRupees(packingCharge) : <span className="text-success-text">{labels.free}</span>}</dd>
            </div>}
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">{fulfillment === "pickup" ? labels.storePickup : labels.homeDelivery}</dt>
              <dd className="shrink-0">{!deliveryKnown ? labels.confirmDelivery : validated?.delivery.deliveryCharge ? formatRupees(validated.delivery.deliveryCharge) : <span className="text-success-text">{labels.free}</span>}</dd>
            </div>
            {breakdown.totalSavings > 0 && <div className="flex justify-between gap-2 font-medium text-success-text"><dt>{labels.totalSavings}</dt><dd className="shrink-0">{formatRupees(breakdown.totalSavings)}</dd></div>}
          </dl>}
          {total !== undefined && <dl className="border-t border-border pt-3">
            <div className="flex items-center justify-between gap-2 font-semibold">
              <dt>{deliveryKnown ? labels.total : labels.estimatedTotal}</dt><dd className="shrink-0 text-base text-primary">{formatRupees(total)}</dd>
            </div>
          </dl>}
          {error && <InlineError>{error}</InlineError>}
        </section>

        <div role="group" aria-label={labels.actions} className="mobile-purchase-action">
          <Button type={pending ? "button" : "submit"} variant="whatsapp"
            className="min-h-12 w-full rounded-lg bg-success px-3 text-center text-sm whitespace-normal normal-case tracking-normal"
            onClick={pending ? orderConfirmation.resume : undefined}
            disabled={!pending && (submitting || !validated || validated.issues.length > 0)}>
            <MessageCircle aria-hidden="true" />{submitLabel}
          </Button>
        </div>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{labels.confirmationNotice}
        </p>
      </div>
    </form>
  );
}
