"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/feedback/inline-error";
import { fromIstInput, promotionInput, promotionStatus, PromotionField, toIstInput } from "@/features/discounts/components/promotion-fields";
import type { CouponRow } from "@/features/coupons/service";
import type { Announcement } from "./service";

export function AnnouncementManager({ initial, coupons }: { initial: Announcement[]; coupons: CouponRow[] }) {
  const [rows, setRows] = useState(initial);
  const [edit, setEdit] = useState<Announcement | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(announcement: Omit<Announcement, "id">, id?: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/announcements", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, announcement }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error?.message ?? "Couldn’t save the announcement.");
      setRows((current) => id ? current.map((row) => row.id === id ? result.data.announcement : row) : [result.data.announcement, ...current]);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t save the announcement.");
      return false;
    } finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "").trim() || null;
    if (await save({
      title: value("title") ?? "", title_te: value("title_te"), description: value("description"),
      description_te: value("description_te"), starts_at: fromIstInput(data.get("starts_at")) ?? "",
      ends_at: fromIstInput(data.get("ends_at")), show_countdown: data.has("show_countdown"),
      coupon_id: value("coupon_id"), cta_label: value("cta_label"), cta_label_te: value("cta_label_te"),
      cta_href: value("cta_href"), is_dismissible: data.has("is_dismissible"), is_active: data.has("is_active"),
    }, edit?.id)) { setEdit(null); setFormKey((key) => key + 1); }
  }

  async function remove(row: Announcement) {
    if (!window.confirm(`Delete “${row.title}”?`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/v1/admin/announcements?id=${row.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setRows((current) => current.filter((item) => item.id !== row.id));
      if (edit?.id === row.id) setEdit(null);
    } catch { setError("Couldn’t delete the announcement."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-4">
    {error && <InlineError>{error}</InlineError>}
    <form key={`${edit?.id ?? "new"}:${formKey}`} onSubmit={submit} className="space-y-4 rounded-lg border border-border bg-card p-4">
      <h2 className="font-semibold">{edit ? "Edit announcement" : "New announcement"}</h2>
      <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2">
        <PromotionField label="Title" name="title" required maxLength={120} defaultValue={edit?.title} />
        <PromotionField label="Telugu title" name="title_te" maxLength={120} defaultValue={edit?.title_te ?? ""} />
        <PromotionField label="Description" name="description" maxLength={240} defaultValue={edit?.description ?? ""} />
        <PromotionField label="Telugu description" name="description_te" maxLength={240} defaultValue={edit?.description_te ?? ""} />
        <PromotionField label="Start time (IST)" name="starts_at" type="datetime-local" required defaultValue={toIstInput(edit?.starts_at)} />
        <PromotionField label="End time (IST, optional)" name="ends_at" type="datetime-local" defaultValue={toIstInput(edit?.ends_at)} />
        <PromotionField label="Button label" name="cta_label" maxLength={40} defaultValue={edit?.cta_label ?? ""} />
        <PromotionField label="Telugu button label" name="cta_label_te" maxLength={40} defaultValue={edit?.cta_label_te ?? ""} />
        <PromotionField label="Button destination" name="cta_href" placeholder="/shop" defaultValue={edit?.cta_href ?? ""} />
        <label className="space-y-1 text-sm"><span className="block font-medium">Linked coupon</span>
          <select name="coupon_id" className={promotionInput} defaultValue={edit?.coupon_id ?? ""}>
            <option value="">None</option>
            {coupons.map((coupon) => <option key={coupon.id} value={coupon.id}>{coupon.code}</option>)}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="show_countdown" defaultChecked={edit?.show_countdown} /> Show countdown</label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="is_dismissible" defaultChecked={edit?.is_dismissible ?? true} /> Allow dismissal</label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={edit?.is_active} /> Enable announcement</label>
      </fieldset>
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save announcement"}</Button>
        {edit && <Button type="button" variant="ghost" disabled={busy} onClick={() => setEdit(null)}>Cancel edit</Button>}
      </div>
    </form>
    <PromotionField label="Search announcements" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted"><tr><th className="p-3">Announcement</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
        <tbody className="divide-y divide-border">
          {rows.filter((row) => `${row.title} ${row.title_te ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())).map((row) => (
            <tr key={row.id}><td className="p-3 font-medium">{row.title}</td><td className="p-3">{promotionStatus(row.is_active, row.starts_at, row.ends_at)}</td>
              <td className="p-3"><div className="flex flex-wrap gap-1">
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setEdit(row)}>Edit</Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void save({ ...row, is_active: !row.is_active }, row.id)}>{row.is_active ? "Deactivate" : "Activate"}</Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void remove(row)}>Delete</Button>
              </div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>;
}
