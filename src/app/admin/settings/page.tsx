import { requireActiveAdmin } from "@/features/auth/service";
import {
  getAdminStoreSettings,
  listAdminDeliveryZones,
} from "@/features/settings/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { AdminPageHeader } from "@/components/layouts/admin-page-header";
import { SettingsManager } from "@/features/settings/components/settings-manager";

export const instant = false;

export default async function AdminSettingsPage() {
  const { user, profile } = await requireActiveAdmin();
  const [settings, zones] = await Promise.all([
    getAdminStoreSettings(),
    listAdminDeliveryZones(),
  ]);

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin/settings"
    >
      <div className="space-y-4 md:space-y-6">
        <AdminPageHeader
          title="Store Settings"
          description="Manage ordering toggle, WhatsApp number, delivery zones, and private payment QR."
          breadcrumbs={[{ label: "Home", href: "/admin" }, { label: "Settings" }]}
        />
        <SettingsManager initialSettings={settings} initialZones={zones} />
      </div>
    </AdminShell>
  );
}
