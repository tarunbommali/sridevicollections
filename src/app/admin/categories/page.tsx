import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminCategories } from "@/features/categories/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { AdminPageHeader } from "@/components/layouts/admin-page-header";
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
      <div className="space-y-4 md:space-y-6">
        <AdminPageHeader
          title="Categories"
          description="Manage store categories, display order, and active visibility."
          breadcrumbs={[{ label: "Home", href: "/admin" }, { label: "Categories" }]}
        />
        <CategoryManager initialCategories={categories} />
      </div>
    </AdminShell>
  );
}
