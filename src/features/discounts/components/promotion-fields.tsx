import type { ComponentProps } from "react";

export const promotionInput = "min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 text-sm";

export function PromotionField({ label, ...input }: ComponentProps<"input"> & { label: string }) {
  return <label className="min-w-0 space-y-1 text-sm">
    <span className="block font-medium">{label}</span>
    <input {...input} className={promotionInput} />
  </label>;
}

export function toIstInput(value?: string | null) {
  return value ? new Date(Date.parse(value) + 330 * 60_000).toISOString().slice(0, 16) : "";
}

export function fromIstInput(value: FormDataEntryValue | null) {
  return value ? new Date(`${value}+05:30`).toISOString() : null;
}

export function promotionStatus(active: boolean, starts: string, ends: string | null) {
  if (!active) return "Inactive";
  const now = Date.now();
  if (ends && Date.parse(ends) <= now) return "Expired";
  return Date.parse(starts) > now ? "Scheduled" : "Active";
}
