"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PaymentQrManager } from "./payment-qr-manager";
import type {
  DeliveryZoneRow,
  StoreSettingsRow,
} from "@/features/settings/service";

interface SettingsManagerProps {
  initialSettings: StoreSettingsRow;
  initialZones: DeliveryZoneRow[];
}

export function SettingsManager({
  initialSettings,
  initialZones,
}: SettingsManagerProps) {
  const [settings, setSettings] = useState(initialSettings);
  const [whatsappNumber, setWhatsappNumber] = useState(
    initialSettings.whatsapp_number ?? "",
  );
  const [orderingEnabled, setOrderingEnabled] = useState(
    initialSettings.ordering_enabled,
  );
  const [homeDeliveryEnabled, setHomeDeliveryEnabled] = useState(
    initialSettings.home_delivery_enabled,
  );
  const [pickupEnabled, setPickupEnabled] = useState(
    initialSettings.pickup_enabled,
  );
  const [giftPackingFee, setGiftPackingFee] = useState(String(initialSettings.gift_packing_fee));
  const [giftPackingFree, setGiftPackingFree] = useState(initialSettings.gift_packing_free);
  const [zones, setZones] = useState(initialZones);
  const [zoneName, setZoneName] = useState("");
  const [zoneMin, setZoneMin] = useState("0");
  const [zoneFee, setZoneFee] = useState("0");
  const [sheetUrl, setSheetUrl] = useState(
    initialSettings.google_sheets_import_url ?? "",
  );
  const [savingSheet, setSavingSheet] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const res = await fetch("/api/v1/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        whatsappNumber: whatsappNumber.trim() || null,
        orderingEnabled,
        homeDeliveryEnabled,
        pickupEnabled,
        giftPackingFee: Number(giftPackingFee),
        giftPackingFree,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to update settings.");
      return;
    }
    setSettings(json.data.settings);
    setMessage("Settings saved.");
  }

  async function handleSaveGoogleSheet(nextUrl: string | null) {
    setError(null);
    setMessage(null);
    setSavingSheet(true);
    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          googleSheetsImportUrl: nextUrl?.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to validate Google Sheet.");
        return;
      }
      setSettings(json.data.settings);
      setSheetUrl(json.data.settings.google_sheets_import_url ?? "");
      setMessage(
        nextUrl?.trim()
          ? "Google Sheet verified and saved."
          : "Google Sheet removed.",
      );
    } finally {
      setSavingSheet(false);
    }
  }

  async function handleAddZone(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/admin/delivery-areas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: zoneName,
        minimumOrderAmount: Number(zoneMin) || 0,
        deliveryCharge: Number(zoneFee) || 0,
        isActive: true,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to create delivery zone.");
      return;
    }
    setZones((prev) => [...prev, json.data.zone]);
    setZoneName("");
    setZoneMin("0");
    setZoneFee("0");
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="rounded-lg border border-success/35 bg-success/10 px-4 py-2 text-sm text-success-text">
          {message}
        </div>
      ) : null}

      <form
        onSubmit={handleSaveSettings}
        className="space-y-4 rounded-xl border border-border bg-card p-6"
      >
        <h2 className="text-base font-semibold text-foreground">
          Store &amp; Ordering Controls
        </h2>
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Store Name</p>
            <p className="font-medium">{settings.store_name}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Address</p>
            <p className="font-medium">{settings.address}</p>
          </div>
        </div>

        <div>
          <label
            htmlFor="set-wa"
            className="block text-sm font-medium text-foreground"
          >
            WhatsApp Number (with country code, e.g. 919876543210)
          </label>
          <input
            id="set-wa"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="91..."
            className="mt-1 min-h-11 w-full max-w-sm rounded-lg border border-border bg-card px-3 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={orderingEnabled}
              onChange={(e) => setOrderingEnabled(e.target.checked)}
              className="size-4"
            />
            WhatsApp ordering enabled
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={pickupEnabled}
              onChange={(e) => setPickupEnabled(e.target.checked)}
              className="size-4"
            />
            Store pickup enabled
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={homeDeliveryEnabled}
              onChange={(e) => setHomeDeliveryEnabled(e.target.checked)}
              className="size-4"
            />
            Home delivery enabled
          </label>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">Gift packing</legend>
          <div>
            <label htmlFor="gift-packing-fee" className="block text-sm font-medium">Charge per pack (₹)</label>
            <input id="gift-packing-fee" type="number" inputMode="numeric" min={1} max={2_147_483_647}
              required value={giftPackingFee} onChange={(event) => setGiftPackingFee(event.target.value)}
              className="mt-1 min-h-11 w-32 rounded-lg border border-border bg-card px-3 text-sm" />
          </div>
          <label className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={giftPackingFree}
              onChange={(event) => setGiftPackingFree(event.target.checked)} className="size-4" />
            Offer free gift packing on eligible items
          </label>
        </fieldset>

        <Button type="submit">Save Settings</Button>
      </form>

      <PaymentQrManager initiallyConfigured={Boolean(initialSettings.payment_qr_public_id && initialSettings.payment_qr_asset_id)} />

      <div className="space-y-4 rounded-xl border border-border bg-card p-6">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Product import settings
          </h2>
          <p className="text-sm text-muted-foreground">
            Configure your default Google Sheets master spreadsheet for product
            imports.
          </p>
        </div>
        <div>
          <label
            htmlFor="set-gsheet"
            className="block text-sm font-medium text-foreground"
          >
            Default Google Sheets URL
          </label>
          <input
            id="set-gsheet"
            type="url"
            value={sheetUrl}
            onChange={(e) => setSheetUrl(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/..."
            className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Only share spreadsheets without confidential purchase costs or
            supplier details; use Excel/CSV upload for private data.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            disabled={savingSheet}
            onClick={() => handleSaveGoogleSheet(sheetUrl)}
          >
            {savingSheet ? "Verifying..." : "Save settings"}
          </Button>
          {settings.google_sheets_import_url ? (
            <>
              <a
                href={settings.google_sheets_import_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center rounded-md border border-border px-3 text-sm font-medium text-foreground hover:bg-muted"
              >
                Open Google Sheet
              </a>
              <Button
                type="button"
                variant="outline"
                disabled={savingSheet}
                onClick={() => handleSaveGoogleSheet(null)}
              >
                Remove
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 rounded-xl border border-border bg-card p-6">
        <h2 className="text-base font-semibold text-foreground">
          Delivery Zones
        </h2>

        <form onSubmit={handleAddZone} className="grid gap-3 sm:grid-cols-4">
          <input
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            placeholder="Village / Area name"
            required
            className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
          />
          <input
            type="number"
            min={0}
            value={zoneMin}
            onChange={(e) => setZoneMin(e.target.value)}
            placeholder="Min order (₹)"
            className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
          />
          <input
            type="number"
            min={0}
            value={zoneFee}
            onChange={(e) => setZoneFee(e.target.value)}
            placeholder="Delivery fee (₹)"
            className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
          />
          <Button type="submit">Add Zone</Button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-4">Area</th>
                <th className="py-2 pr-4">Min Order</th>
                <th className="py-2 pr-4">Fee</th>
                <th className="py-2 pr-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {zones.map((z) => (
                <tr key={z.id}>
                  <td className="py-2 pr-4 font-medium">{z.name}</td>
                  <td className="py-2 pr-4">₹{z.minimum_order_amount}</td>
                  <td className="py-2 pr-4">₹{z.delivery_charge}</td>
                  <td className="py-2 pr-4">
                    {z.is_active ? "Active" : "Inactive"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
