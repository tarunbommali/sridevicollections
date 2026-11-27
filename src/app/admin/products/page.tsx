import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminCategories } from "@/features/categories/service";
import { listAdminProducts } from "@/features/products/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { ProductList } from "@/features/products/components/product-list";

export const instant = false;

export default async function AdminProductsPage() {
  const { user, profile } = await requireActiveAdmin();
  const [products, categories] = await Promise.all([
    listAdminProducts(),
    listAdminCategories(),
  ]);

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin/products"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Products</h1>
          <p className="text-sm text-muted-foreground">
            Manage drafts, published products, variants, and archive state.
          </p>
        </div>
        <ProductList initialProducts={products} categories={categories} />
      </div>
    </AdminShell>
  );
}
