import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminCategories } from "@/features/categories/service";
import { listAdminProductsPage } from "@/features/products/service";
import { getAdminStoreSettings } from "@/features/settings/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { ProductList } from "@/features/products/components/product-list";

export const instant = false;

export default async function AdminProductsPage() {
  const { user, profile } = await requireActiveAdmin();
  const [productPage, categories, settings] = await Promise.all([
    listAdminProductsPage({ page: 1, pageSize: 25 }),
    listAdminCategories(),
    getAdminStoreSettings().catch(() => null),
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
        <ProductList
          initialProducts={productPage.products}
          initialTotal={productPage.total}
          serverPaginated
          categories={categories}
          initialGoogleSheet={{
            url: settings?.google_sheets_import_url ?? null,
            lastFetchedAt: settings?.google_sheets_last_fetched_at ?? null,
          }}
        />
      </div>
    </AdminShell>
  );
}
