import { requireActiveAdmin } from "@/features/auth/service";
import { listInventoryItems } from "@/features/inventory/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { AdminPageHeader } from "@/components/layouts/admin-page-header";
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
      <div className="space-y-4 md:space-y-6">
        <AdminPageHeader
          title="Inventory"
          description="Manage product stock and track inventory changes."
          breadcrumbs={[{ label: "Home", href: "/admin" }, { label: "Inventory" }]}
        />
        <InventoryManager initialItems={items} />
      </div>
    </AdminShell>
  );
}
