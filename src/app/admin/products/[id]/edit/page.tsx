import { notFound } from "next/navigation";
import { requireActiveAdmin } from "@/features/auth/service";
import { listAdminCategories } from "@/features/categories/service";
import { listProductImages } from "@/features/images/service";
import { getAdminProductById } from "@/features/products/service";
import { isAppError } from "@/lib/errors/app-error";
import { AdminShell } from "@/components/layouts/admin-shell";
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
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Edit {product.name}
          </h1>
          <p className="font-mono text-xs text-muted-foreground">
            {product.sku}
          </p>
        </div>
        <ProductEditor
          categories={categories}
          initialProduct={product}
          initialImages={images}
        />
      </div>
    </AdminShell>
  );
}
