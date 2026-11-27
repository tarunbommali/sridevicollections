import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminDiscounts } from "@/features/discounts/service";
import { listAdminCoupons, listAdminCouponTargets } from "@/features/coupons/service";
import { listAdminAnnouncements } from "@/features/announcements/service";
import { createClient } from "@/lib/server";
import { AdminShell } from "@/components/layouts/admin-shell";
import { OffersManager } from "@/features/discounts/components/offers-manager";

export const instant = false;

export default async function AdminOffersPage() {
  const { user, profile } = await requireActiveAdmin();
  const db = await createClient();
  const [discounts, coupons, announcements, targets, products, categories] = await Promise.all([
    listAdminDiscounts(),
    listAdminCoupons(),
    listAdminAnnouncements(),
    listAdminCouponTargets(),
    db.from("products").select("id,name").order("name"),
    db.from("categories").select("id,name").order("name"),
  ]);

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin/offers"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Offers
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage store discounts and announcements.
          </p>
        </div>
        <OffersManager initialDiscounts={discounts} initialCoupons={coupons} initialAnnouncements={announcements}
          initialTargets={targets} products={products.data ?? []} categories={categories.data ?? []} />
      </div>
    </AdminShell>
  );
}
