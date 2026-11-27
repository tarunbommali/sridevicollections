"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/feedback/inline-error";
import { fromIstInput, promotionInput, promotionStatus, PromotionField, toIstInput } from "@/features/discounts/components/promotion-fields";
import type { CouponRow, CouponTarget } from "./service";

type Choice = { id: string; name: string };

export function CouponManager({ coupons, setCoupons, initialTargets, products, categories }: {
  coupons: CouponRow[];
  setCoupons: (update: (rows: CouponRow[]) => CouponRow[]) => void;
  initialTargets: CouponTarget[];
  products: Choice[];
  categories: Choice[];
}) {
  const [targets, setTargets] = useState(initialTargets);
  const [edit, setEdit] = useState<CouponRow | null>(null);
  const [version, setVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function request(method: string, id?: string, payload?: object): Promise<CouponRow | undefined> {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/v1/admin/coupons${id ? `/${id}` : ""}`, {
        method, headers: { "Content-Type": "application/json" }, body: payload && JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok || !json.success) throw new Error(json.error?.message ?? "Couldn’t update the coupon.");
      if (method === "DELETE") {
        setCoupons((rows) => rows.filter((row) => row.id !== id));
        setTargets((rows) => rows.filter((row) => row.coupon_id !== id));
        if (edit?.id === id) setEdit(null);
        return;
      }
      const saved: CouponRow = json.data.coupon;
      setCoupons((rows) => id ? rows.map((row) => row.id === id ? saved : row) : [saved, ...rows]);
      return saved;
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Couldn’t update the coupon."); }
    finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const targetProductIds = data.getAll("products").map(String);
    const targetCategoryIds = data.getAll("categories").map(String);
    const saved = await request(edit ? "PATCH" : "POST", edit?.id, {
      code: data.get("code"), name: data.get("name"), description: String(data.get("description")).trim() || null,
      type: data.get("type"), value: Number(data.get("value")), minimumCartValue: Number(data.get("minimum")),
      maximumDiscount: data.get("maximum") ? Number(data.get("maximum")) : null,
      startsAt: fromIstInput(data.get("starts")), endsAt: fromIstInput(data.get("ends")),
      appliesToAll: data.has("all"), isActive: data.has("active"), isPublic: data.has("public"),
      targetProductIds, targetCategoryIds,
    });
    if (!saved) return;
    setTargets((rows) => [
      ...rows.filter((row) => row.coupon_id !== saved.id),
      ...(saved.applies_to_all ? [] : [
        ...targetProductIds.map((id) => ({ coupon_id: saved.id, product_id: id, category_id: null })),
        ...targetCategoryIds.map((id) => ({ coupon_id: saved.id, product_id: null, category_id: id })),
      ]),
    ]);
    setEdit(null);
    setVersion((value) => value + 1);
  }

  const selected = targets.filter((target) => target.coupon_id === edit?.id);
  return <div className="space-y-4">
    {error && <InlineError>{error}</InlineError>}
    <form key={`${edit?.id ?? "new"}:${version}`} onSubmit={submit} className="space-y-4 rounded-lg border border-border bg-card p-4">
      <h2 className="font-semibold">{edit ? "Edit coupon" : "New coupon"}</h2>
      <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2">
        <PromotionField label="Coupon code" name="code" required minLength={2} maxLength={32} defaultValue={edit?.code} />
        <PromotionField label="Coupon name" name="name" required minLength={2} maxLength={120} defaultValue={edit?.name} />
        <PromotionField label="Description" name="description" maxLength={500} defaultValue={edit?.description ?? ""} />
        <label className="space-y-1 text-sm"><span className="block font-medium">Discount type</span>
          <select name="type" className={promotionInput} defaultValue={edit?.type ?? "percentage"}>
            <option value="percentage">Percentage (%)</option><option value="fixed_amount">Fixed amount (₹)</option>
            {edit?.type === "fixed_price" && <option value="fixed_price">Fixed price (₹)</option>}
          </select>
        </label>
        <PromotionField label="Discount value" name="value" type="number" min={1} required defaultValue={edit?.value} />
        <PromotionField label="Minimum order (₹)" name="minimum" type="number" min={0} defaultValue={edit?.minimum_cart_value} />
        <PromotionField label="Maximum discount (₹)" name="maximum" type="number" min={1} defaultValue={edit?.maximum_discount ?? ""} />
        <PromotionField label="Start time (IST)" name="starts" type="datetime-local" required defaultValue={toIstInput(edit?.starts_at)} />
        <PromotionField label="Expiry time (IST)" name="ends" type="datetime-local" required defaultValue={toIstInput(edit?.ends_at)} />
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="all" defaultChecked={edit?.applies_to_all ?? true} /> All products</label>
        <label className="space-y-1 text-sm"><span className="block font-medium">Eligible products</span>
          <select name="products" multiple className={promotionInput} defaultValue={selected.flatMap((row) => row.product_id ? [row.product_id] : [])}>
            {products.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm"><span className="block font-medium">Eligible categories</span>
          <select name="categories" multiple className={promotionInput} defaultValue={selected.flatMap((row) => row.category_id ? [row.category_id] : [])}>
            {categories.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={edit?.is_active ?? true} /> Enable coupon</label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="public" defaultChecked={edit?.is_public ?? true} /> Available at customer checkout</label>
      </fieldset>
      <p className="text-xs text-muted-foreground">Uncheck All products to use the selected products and categories.</p>
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save coupon"}</Button>
        {edit && <Button type="button" variant="ghost" disabled={busy} onClick={() => setEdit(null)}>Cancel edit</Button>}
      </div>
    </form>
    <PromotionField label="Search coupons" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full text-left text-sm"><thead className="bg-muted"><tr><th className="p-3">Coupon</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
        <tbody className="divide-y divide-border">
          {coupons.filter((row) => `${row.code} ${row.name}`.toLowerCase().includes(search.trim().toLowerCase())).map((row) => (
            <tr key={row.id}><td className="p-3"><strong>{row.code}</strong><p>{row.name}</p></td>
              <td className="p-3">{promotionStatus(row.is_active, row.starts_at, row.ends_at)}</td>
              <td className="p-3"><div className="flex flex-wrap gap-1">
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setEdit(row)}>Edit</Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void request("PATCH", row.id, { isActive: !row.is_active })}>{row.is_active ? "Deactivate" : "Activate"}</Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { if (window.confirm(`Delete coupon ${row.code}?`)) void request("DELETE", row.id); }}>Delete</Button>
              </div></td></tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>;
}
