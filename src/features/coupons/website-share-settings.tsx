"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/feedback/inline-error";
import { PromotionField, promotionInput } from "@/features/discounts/components/promotion-fields";
import type { StoreSettingsRow } from "@/features/settings/service";
import { isActivePublicCoupon } from "./availability";
import type { CouponRow } from "./service";

export type WebsiteShareSettings = Pick<StoreSettingsRow,
  "website_share_coupon_id" | "website_share_message_en" | "website_share_message_te">;

export function WebsiteShareSettingsForm({ coupons, initial }: {
  coupons: CouponRow[];
  initial: WebsiteShareSettings;
}) {
  const [couponId, setCouponId] = useState(initial.website_share_coupon_id ?? "");
  const [messageEn, setMessageEn] = useState(initial.website_share_message_en ?? "");
  const [messageTe, setMessageTe] = useState(initial.website_share_message_te ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const choices = coupons.filter((coupon) => isActivePublicCoupon(coupon));
  const unavailable = couponId && !choices.some((coupon) => coupon.id === couponId);
  const unavailableCoupon = coupons.find((coupon) => coupon.id === couponId);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setSaved(false);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ websiteShare: { couponId: couponId || null, messageEn, messageTe } }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error?.message ?? "Couldn’t save website sharing.");
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t save website sharing.");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={save} className="space-y-3 rounded-lg border border-border bg-card p-4">
    <h2 className="font-semibold">Website sharing</h2>
    <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2" onChange={() => setSaved(false)}>
      <label className="space-y-1 text-sm sm:col-span-2">
        <span className="block font-medium">Promotional coupon</span>
        <select className={promotionInput} value={couponId} onChange={(event) => {
          setCouponId(event.target.value);
          setMessageEn("");
          setMessageTe("");
        }}>
          <option value="">Share without a coupon</option>
          {unavailable && <option value={couponId} disabled>{unavailableCoupon?.code ?? "Previous selection"} (unavailable)</option>}
          {choices.map((coupon) => <option key={coupon.id} value={coupon.id}>{coupon.code} — {coupon.name}</option>)}
        </select>
      </label>
      {couponId && !unavailable && <>
        <PromotionField label="Extra promotional line in English (optional)" maxLength={240}
          value={messageEn} onChange={(event) => setMessageEn(event.target.value)} />
        <PromotionField label="Extra promotional line in Telugu (optional)" maxLength={240}
          value={messageTe} onChange={(event) => setMessageTe(event.target.value)} />
      </>}
    </fieldset>
    {error && <InlineError>{error}</InlineError>}
    {saved && <p role="status" className="text-sm">Website sharing saved.</p>}
    <Button type="submit" disabled={busy || Boolean(unavailable)}>{busy ? "Saving…" : "Save website sharing"}</Button>
  </form>;
}
