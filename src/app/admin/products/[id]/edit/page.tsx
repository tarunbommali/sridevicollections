import { notFound } from "next/navigation";
import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminCategories } from "@/features/categories/service";
import { listProductImages } from "@/features/images/service";
import { getAdminProductById } from "@/features/products/service";
import { isAppError } from "@/lib/errors/app-error";
import { AdminShell } from "@/components/layouts/admin-shell";
import { AdminPageHeader } from "@/components/layouts/admin-page-header";
import { ProductEditor } from "@/features/products/components/product-editor";

export const instant = false;

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user, profile } = await requireActiveAdmin();
  const { id } = await params;

  let product;
  try {
    product = await getAdminProductById(id);
  } catch (error) {
    if (isAppError(error) && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const [categories, images] = await Promise.all([
    listAdminCategories(),
    listProductImages(id),
  ]);

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin/products"
    >
      <div className="space-y-4 md:space-y-6">
        <AdminPageHeader
          title={`Edit ${product.name}`}
          description={<span className="font-mono text-xs">{product.sku}</span>}
          breadcrumbs={[
            { label: "Home", href: "/admin" },
            { label: "Products", href: "/admin/products" },
            { label: "Edit" },
          ]}
        />
        <ProductEditor
          categories={categories}
          initialProduct={product}
          initialImages={images}
        />
      </div>
    </AdminShell>
  );
}
