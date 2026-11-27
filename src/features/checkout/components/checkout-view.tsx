"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { useCart } from "@/features/cart/cart-context";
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
  const [validated, setValidated] = useState<ValidatedCartResponse | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated || state.items.length === 0) return;

    fetch("/api/v1/cart/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: state.items,
        couponCode: state.couponCode,
        fulfillment,
        areaId: fulfillment === "delivery" ? areaId || null : null,
      }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.success) {
          setValidated(json.data as ValidatedCartResponse);
        }
      });
  }, [state.items, state.couponCode, fulfillment, areaId, hydrated]);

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
    setError(null);
    setWhatsappUrl(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/v1/checkout/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Checkout validation failed.");
        return;
      }

      if (json.data.requiresReview) {
        setValidated(json.data);
        setError(
          json.data.issues?.[0] ??
            "Please review updated prices or availability.",
        );
        return;
      }

      setWhatsappUrl(json.data.whatsappUrl);
      window.open(json.data.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch {
      setError("Network error while preparing WhatsApp order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleCheckout} className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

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
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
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
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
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
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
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
                className="mt-1 w-full rounded-lg border border-border bg-white p-3 text-sm"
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
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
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
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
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
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-sm"
            >
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
            </select>
          </div>
        </div>
      </div>

      {validated ? (
        <div className="space-y-2 rounded-xl border border-border bg-card p-5 text-sm">
          <div className="flex justify-between">
            <span>Items Subtotal</span>
            <span>₹{validated.pricing.finalSubtotal}</span>
          </div>
          <div className="flex justify-between">
            <span>Delivery</span>
            <span>₹{validated.delivery.deliveryCharge}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
            <span>Total</span>
            <span>₹{validated.grandTotal}</span>
          </div>
        </div>
      ) : null}

      <Button
        type="submit"
        variant="whatsapp"
        size="lg"
        className="w-full"
        disabled={submitting || (validated?.issues.length ?? 0) > 0}
      >
        {submitting ? "Preparing WhatsApp Message..." : "Send Order on WhatsApp"}
      </Button>

      {whatsappUrl ? (
        <p className="text-center text-xs text-muted-foreground">
          If WhatsApp did not open automatically,{" "}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline"
          >
            tap here to open WhatsApp
          </a>
          . Your cart stays saved until you clear it.
        </p>
      ) : null}
    </form>
  );
}
