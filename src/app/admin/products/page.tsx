import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminCategories } from "@/features/categories/service";
import { listAdminProductsPage } from "@/features/products/service";
import { getAdminStoreSettings } from "@/features/settings/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { AdminPageHeader } from "@/components/layouts/admin-page-header";
import { ProductList } from "@/features/products/components/product-list";

export const instant = false;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const [{ user, profile }, params] = await Promise.all([
    requireActiveAdmin(),
    searchParams ?? Promise.resolve({ tab: undefined }),
  ]);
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
      <div className="space-y-4 md:space-y-6">
        <AdminPageHeader
          title="Products"
          description="Manage drafts, published products, variants, and archive state."
          breadcrumbs={[{ label: "Home", href: "/admin" }, { label: "Products" }]}
          hideMobileBreadcrumb
        />
        <ProductList
          initialProducts={productPage.products}
          initialTotal={productPage.total}
          serverPaginated
          initialTab={params.tab === "import" ? "import" : "products"}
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
