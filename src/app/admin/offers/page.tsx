import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminDiscounts } from "@/features/discounts/service";
import { listAdminCoupons } from "@/features/coupons/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { OffersManager } from "@/features/discounts/components/offers-manager";

export const instant = false;

export default async function AdminOffersPage() {
  const { user, profile } = await requireActiveAdmin();
  const [discounts, coupons] = await Promise.all([
    listAdminDiscounts(),
    listAdminCoupons(),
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
            Offers &amp; Coupons
          </h1>
          <p className="text-sm text-muted-foreground">
            Automatic discounts (product &gt; category &gt; store) and single
            promotional coupons.
          </p>
        </div>
        <OffersManager initialDiscounts={discounts} initialCoupons={coupons} />
      </div>
    </AdminShell>
  );
}
