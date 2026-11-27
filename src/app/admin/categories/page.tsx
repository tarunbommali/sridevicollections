import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminCategories } from "@/features/categories/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { CategoryManager } from "@/features/categories/components/category-manager";

export const instant = false;

export default async function AdminCategoriesPage() {
  const { user, profile } = await requireActiveAdmin();
  const categories = await listAdminCategories();

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin/categories"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Categories</h1>
          <p className="text-sm text-muted-foreground">
            Manage store categories, display order, and active visibility.
          </p>
        </div>
        <CategoryManager initialCategories={categories} />
      </div>
    </AdminShell>
  );
}
