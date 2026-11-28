"use client";

import { useState } from "react";
import { Plus, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DiscountRow } from "@/features/discounts/service";
import type { CouponRow, CouponTarget } from "@/features/coupons/service";
import { CouponManager } from "@/features/coupons/coupon-manager";
import { WebsiteShareSettingsForm, type WebsiteShareSettings } from "@/features/coupons/website-share-settings";
import { AnnouncementManager } from "@/features/announcements/announcement-manager";
import type { Announcement } from "@/features/announcements/service";

interface OffersManagerProps {
  initialDiscounts: DiscountRow[];
  initialCoupons: CouponRow[];
  initialAnnouncements: Announcement[];
  initialTargets: CouponTarget[];
  products: { id: string; name: string }[];
  categories: { id: string; name: string }[];
  websiteShare: WebsiteShareSettings;
}

export function OffersManager({
  initialDiscounts,
  initialCoupons, initialAnnouncements, initialTargets, products, categories, websiteShare,
}: OffersManagerProps) {
  const [tab, setTab] = useState<"discounts" | "coupons" | "announcements">("discounts");
  const [discounts, setDiscounts] = useState<DiscountRow[]>(initialDiscounts);
  const [coupons, setCoupons] = useState<CouponRow[]>(initialCoupons);
  const [createDiscountOpen, setCreateDiscountOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Discount form
  const [discName, setDiscName] = useState("");
  const [discType, setDiscType] = useState<
    "percentage" | "fixed_amount" | "fixed_price"
  >("percentage");
  const [discValue, setDiscValue] = useState("10");
  const [discStarts, setDiscStarts] = useState("2026-11-26T00:00");
  const [discEnds, setDiscEnds] = useState("2026-12-31T23:59");

  async function handleCreateDiscount(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/admin/discounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: discName,
        scope: "store",
        type: discType,
        value: Number(discValue),
        startsAt: new Date(discStarts).toISOString(),
        endsAt: new Date(discEnds).toISOString(),
        isActive: true,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to create discount.");
      return;
    }
    setDiscounts((prev) => [json.data.discount, ...prev]);
    setDiscName("");
    setCreateDiscountOpen(false);
  }

  async function handleToggleDiscount(discount: DiscountRow) {
    setError(null);
    const res = await fetch(`/api/v1/admin/discounts/${discount.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !discount.is_active }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to update discount.");
      return;
    }
    setDiscounts((prev) =>
      prev.map((d) => (d.id === discount.id ? json.data.discount : d)),
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
        <Button
          type="button"
          variant={tab === "discounts" ? "default" : "outline"}
          onClick={() => setTab("discounts")}
          className="min-h-10 rounded-lg px-2 text-xs normal-case tracking-normal sm:px-4 sm:text-sm"
        >
          Product offers
        </Button>
        <Button
          type="button"
          variant={tab === "coupons" ? "default" : "outline"}
          onClick={() => setTab("coupons")}
          className="min-h-10 rounded-lg px-2 text-xs normal-case tracking-normal sm:px-4 sm:text-sm"
        >
          Coupons
        </Button>
        <Button
          type="button"
          variant={tab === "announcements" ? "default" : "outline"}
          onClick={() => setTab("announcements")}
          className="min-h-10 rounded-lg px-2 text-xs normal-case tracking-normal sm:px-4 sm:text-sm"
        >
          Announcements
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

      {tab === "discounts" ? (
        <div className="space-y-4 md:space-y-6">
          <div className="flex items-center justify-between gap-2 md:hidden">
            <h2 className="text-base font-semibold text-foreground">Store discounts</h2>
            <Button
              type="button"
              size="sm"
              onClick={() => setCreateDiscountOpen((prev) => !prev)}
              className="rounded-lg normal-case tracking-normal"
            >
              <Plus aria-hidden="true" className="size-4" />
              <span>{createDiscountOpen ? "Close" : "Create offer"}</span>
            </Button>
          </div>

          <form
            onSubmit={handleCreateDiscount}
            className={`${createDiscountOpen ? "grid" : "hidden md:grid"} gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-3 sm:gap-4 sm:p-6`}
          >
            <input
              value={discName}
              onChange={(e) => setDiscName(e.target.value)}
              placeholder="Store-wide offer name"
              required
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
            />
            <select
              value={discType}
              onChange={(e) =>
                setDiscType(
                  e.target.value as "percentage" | "fixed_amount" | "fixed_price",
                )
              }
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed_amount">Fixed Amount (₹ off)</option>
              <option value="fixed_price">Fixed Price (₹)</option>
            </select>
            <input
              type="number"
              min={1}
              value={discValue}
              onChange={(e) => setDiscValue(e.target.value)}
              required
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
            />
            <input
              type="datetime-local"
              value={discStarts}
              onChange={(e) => setDiscStarts(e.target.value)}
              required
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
            />
            <input
              type="datetime-local"
              value={discEnds}
              onChange={(e) => setDiscEnds(e.target.value)}
              required
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm"
            />
            <Button type="submit" className="rounded-lg normal-case tracking-normal">
              Create store discount
            </Button>
          </form>

          {discounts.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center">
              <Tag aria-hidden="true" className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-semibold text-foreground">No offers yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Create an offer to promote your products.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-card md:overflow-x-auto">
              <table className="block w-full text-left text-sm md:table">
                <thead className="sr-only border-b border-border bg-muted/50 text-xs text-muted-foreground md:not-sr-only md:table-header-group">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Scope</th>
                    <th className="px-4 py-3">Value</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="block divide-y divide-border md:table-row-group">
                  {discounts.map((d) => (
                    <tr key={d.id} className="flex items-center justify-between gap-3 px-3.5 py-3 md:table-row md:px-0 md:py-0">
                      <td className="min-w-0 flex-1 font-medium md:px-4 md:py-3">
                        <p className="truncate">{d.name}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground md:hidden">
                          {d.scope} · {d.type === "percentage" ? `${d.value}%` : `₹${d.value}`} · {d.is_active ? "Active" : "Inactive"}
                        </p>
                      </td>
                      <td className="hidden capitalize md:table-cell md:px-4 md:py-3">{d.scope}</td>
                      <td className="hidden md:table-cell md:px-4 md:py-3">
                        {d.type === "percentage" ? `${d.value}%` : `₹${d.value}`}
                      </td>
                      <td className="hidden md:table-cell md:px-4 md:py-3">
                        {d.is_active ? "Active" : "Inactive"}
                      </td>
                      <td className="shrink-0 md:px-4 md:py-3 md:text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="rounded-lg normal-case tracking-normal"
                          onClick={() => handleToggleDiscount(d)}
                        >
                          {d.is_active ? "Deactivate" : "Activate"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
      <div hidden={tab !== "coupons"} className="space-y-4">
        <WebsiteShareSettingsForm coupons={coupons} initial={websiteShare} />
        <CouponManager coupons={coupons} setCoupons={setCoupons} initialTargets={initialTargets} products={products} categories={categories} />
      </div>
      <div hidden={tab !== "announcements"}><AnnouncementManager initial={initialAnnouncements} coupons={coupons} /></div>
    </div>
  );
}
