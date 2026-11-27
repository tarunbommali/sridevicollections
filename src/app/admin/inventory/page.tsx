import { requireActiveAdmin } from "@/features/auth/service";
import {
  listInventoryItems,
  listStockMovements,
} from "@/features/inventory/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { InventoryManager } from "@/features/inventory/components/inventory-manager";

export const instant = false;

export default async function AdminInventoryPage() {
  const { user, profile } = await requireActiveAdmin();
  const [items, movements] = await Promise.all([
    listInventoryItems(),
    listStockMovements(50),
  ]);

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
            Atomic stock adjustments, low-stock alerts, expiry tracking, and
            immutable movement history.
          </p>
        </div>
        <InventoryManager initialItems={items} initialMovements={movements} />
      </div>
    </AdminShell>
  );
}
