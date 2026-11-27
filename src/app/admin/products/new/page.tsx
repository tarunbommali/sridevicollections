import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminCategories } from "@/features/categories/service";
import { AdminShell } from "@/components/layouts/admin-shell";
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
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">New Product</h1>
          <p className="text-sm text-muted-foreground">
            New products start as drafts until stock is verified.
          </p>
        </div>
        <ProductEditor categories={categories} />
      </div>
    </AdminShell>
  );
}
