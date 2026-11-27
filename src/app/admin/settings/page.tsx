import { requireActiveAdmin } from "@/features/auth/service";
import {
  getAdminStoreSettings,
  listAdminDeliveryZones,
} from "@/features/settings/service";
import { AdminShell } from "@/components/layouts/admin-shell";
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
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Store Settings</h1>
          <p className="text-sm text-muted-foreground">
            Manage ordering toggle, WhatsApp number, delivery zones, and private
            payment QR.
          </p>
        </div>
        <SettingsManager initialSettings={settings} initialZones={zones} />
      </div>
    </AdminShell>
  );
}
