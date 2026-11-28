import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminCategories } from "@/features/categories/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { AdminPageHeader } from "@/components/layouts/admin-page-header";
import { ProductEditor } from "@/features/products/components/product-editor";

export const instant = false;

export default async function AdminNewProductPage() {
  const { user, profile } = await requireActiveAdmin();
  const categories = await listAdminCategories();

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin/products"
    >
      <div className="space-y-4 md:space-y-6">
        <AdminPageHeader
          title="New Product"
          description="New products start as drafts until stock is verified."
          breadcrumbs={[
            { label: "Home", href: "/admin" },
            { label: "Products", href: "/admin/products" },
            { label: "New product" },
          ]}
        />
        <ProductEditor categories={categories} />
      </div>
    </AdminShell>
  );
}
