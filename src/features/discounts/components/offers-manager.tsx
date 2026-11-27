"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { DiscountRow } from "@/features/discounts/service";
import type { CouponRow } from "@/features/coupons/service";

interface OffersManagerProps {
  initialDiscounts: DiscountRow[];
  initialCoupons: CouponRow[];
}

export function OffersManager({
  initialDiscounts,
  initialCoupons,
}: OffersManagerProps) {
  const [tab, setTab] = useState<"discounts" | "coupons">("discounts");
  const [discounts, setDiscounts] = useState<DiscountRow[]>(initialDiscounts);
  const [coupons, setCoupons] = useState<CouponRow[]>(initialCoupons);
  const [error, setError] = useState<string | null>(null);

  // Discount form
  const [discName, setDiscName] = useState("");
  const [discType, setDiscType] = useState<
    "percentage" | "fixed_amount" | "fixed_price"
  >("percentage");
  const [discValue, setDiscValue] = useState("10");
  const [discStarts, setDiscStarts] = useState("2026-11-26T00:00");
  const [discEnds, setDiscEnds] = useState("2026-12-31T23:59");

  // Coupon form
  const [couponCode, setCouponCode] = useState("");
  const [couponName, setCouponName] = useState("");
  const [couponType, setCouponType] = useState<"percentage" | "fixed_amount">(
    "percentage",
  );
  const [couponValue, setCouponValue] = useState("10");
  const [couponMinCart, setCouponMinCart] = useState("0");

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

  async function handleCreateCoupon(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: couponCode,
        name: couponName,
        type: couponType,
        value: Number(couponValue),
        minimumCartValue: Number(couponMinCart) || 0,
        appliesToAll: true,
        startsAt: new Date(discStarts).toISOString(),
        endsAt: new Date(discEnds).toISOString(),
        isActive: true,
        isPublic: true,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to create coupon.");
      return;
    }
    setCoupons((prev) => [json.data.coupon, ...prev]);
    setCouponCode("");
    setCouponName("");
  }

  async function handleToggleCoupon(coupon: CouponRow) {
    setError(null);
    const res = await fetch(`/api/v1/admin/coupons/${coupon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !coupon.is_active }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? "Failed to update coupon.");
      return;
    }
    setCoupons((prev) =>
      prev.map((c) => (c.id === coupon.id ? json.data.coupon : c)),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <Button
          type="button"
          variant={tab === "discounts" ? "default" : "outline"}
          onClick={() => setTab("discounts")}
        >
          Discount Campaigns ({discounts.length})
        </Button>
        <Button
          type="button"
          variant={tab === "coupons" ? "default" : "outline"}
          onClick={() => setTab("coupons")}
        >
          Coupons ({coupons.length})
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
        <div className="space-y-6">
          <form
            onSubmit={handleCreateDiscount}
            className="grid gap-4 rounded-xl border border-border bg-card p-6 sm:grid-cols-3"
          >
            <input
              value={discName}
              onChange={(e) => setDiscName(e.target.value)}
              placeholder="Store-wide offer name"
              required
              className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm"
            />
            <select
              value={discType}
              onChange={(e) =>
                setDiscType(
                  e.target.value as "percentage" | "fixed_amount" | "fixed_price",
                )
              }
              className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm"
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
              className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm"
            />
            <input
              type="datetime-local"
              value={discStarts}
              onChange={(e) => setDiscStarts(e.target.value)}
              required
              className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm"
            />
            <input
              type="datetime-local"
              value={discEnds}
              onChange={(e) => setDiscEnds(e.target.value)}
              required
              className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm"
            />
            <Button type="submit">Create Store Discount</Button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Scope</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {discounts.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-medium">{d.name}</td>
                    <td className="px-4 py-3 capitalize">{d.scope}</td>
                    <td className="px-4 py-3">
                      {d.type === "percentage" ? `${d.value}%` : `₹${d.value}`}
                    </td>
                    <td className="px-4 py-3">
                      {d.is_active ? "Active" : "Inactive"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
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
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateCoupon}
            className="grid gap-4 rounded-xl border border-border bg-card p-6 sm:grid-cols-3"
          >
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Code (e.g. FEST10)"
              required
              className="min-h-11 rounded-lg border border-border bg-white px-3 font-mono text-sm uppercase"
            />
            <input
              value={couponName}
              onChange={(e) => setCouponName(e.target.value)}
              placeholder="Coupon title"
              required
              className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm"
            />
            <select
              value={couponType}
              onChange={(e) =>
                setCouponType(e.target.value as "percentage" | "fixed_amount")
              }
              className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed_amount">Fixed Amount (₹)</option>
            </select>
            <input
              type="number"
              min={1}
              value={couponValue}
              onChange={(e) => setCouponValue(e.target.value)}
              placeholder="Value"
              required
              className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm"
            />
            <input
              type="number"
              min={0}
              value={couponMinCart}
              onChange={(e) => setCouponMinCart(e.target.value)}
              placeholder="Min cart (₹)"
              className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm"
            />
            <Button type="submit">Create Coupon</Button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Min Cart</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {coupons.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono font-semibold">
                      {c.code}
                    </td>
                    <td className="px-4 py-3">{c.name}</td>
                    <td className="px-4 py-3">
                      {c.type === "percentage" ? `${c.value}%` : `₹${c.value}`}
                    </td>
                    <td className="px-4 py-3">₹{c.minimum_cart_value}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleCoupon(c)}
                      >
                        {c.is_active ? "Deactivate" : "Activate"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
