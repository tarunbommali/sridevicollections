import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminDiscounts } from "@/features/discounts/service";
import { listAdminCoupons, listAdminCouponTargets } from "@/features/coupons/service";
import { listAdminAnnouncements } from "@/features/announcements/service";
import { createClient } from "@/lib/server";
import { AdminShell } from "@/components/layouts/admin-shell";
import { AdminPageHeader } from "@/components/layouts/admin-page-header";
import { OffersManager } from "@/features/discounts/components/offers-manager";
import { getAdminStoreSettings } from "@/features/settings/service";

export const instant = false;

export default async function AdminOffersPage() {
  const { user, profile } = await requireActiveAdmin();
  const db = await createClient();
  const [discounts, coupons, announcements, targets, products, categories, settings] = await Promise.all([
    listAdminDiscounts(),
    listAdminCoupons(),
    listAdminAnnouncements(),
    listAdminCouponTargets(),
    db.from("products").select("id,name").order("name"),
    db.from("categories").select("id,name").order("name"),
    getAdminStoreSettings(),
  ]);

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin/offers"
    >
      <div className="space-y-4 md:space-y-6">
        <AdminPageHeader
          title="Offers"
          description="Manage store discounts and announcements."
          breadcrumbs={[{ label: "Home", href: "/admin" }, { label: "Offers" }]}
        />
        <OffersManager initialDiscounts={discounts} initialCoupons={coupons} initialAnnouncements={announcements}
          initialTargets={targets} products={products.data ?? []} categories={categories.data ?? []}
          websiteShare={{
            website_share_coupon_id: settings.website_share_coupon_id,
            website_share_message_en: settings.website_share_message_en,
            website_share_message_te: settings.website_share_message_te,
          }} />
      </div>
    </AdminShell>
  );
}
