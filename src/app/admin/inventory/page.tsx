import { requireActiveAdmin } from "@/features/auth/service";
import { listInventoryItems } from "@/features/inventory/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { InventoryManager } from "@/features/inventory/components/inventory-manager";

export const instant = false;

export default async function AdminInventoryPage() {
  const { user, profile } = await requireActiveAdmin();
  const items = await listInventoryItems().catch(() => null);

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin/inventory"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Manage product stock and track inventory changes.
          </p>
        </div>
        <InventoryManager initialItems={items} />
      </div>
    </AdminShell>
  );
}
