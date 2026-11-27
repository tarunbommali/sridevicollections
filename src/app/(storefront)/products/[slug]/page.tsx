import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { ProductDetailView } from "@/features/storefront/components/product-detail-view";
import {
  getPublicProductBySlug,
  getPublicStoreInfo,
  listPublicCatalogue,
} from "@/features/storefront/service";

export const instant = false;

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, store, relatedCatalogue] = await Promise.all([
    getPublicProductBySlug(slug),
    getPublicStoreInfo(),
    listPublicCatalogue({ limit: 4 }),
  ]);

  if (!product) {
    notFound();
  }

  const relatedProducts = relatedCatalogue.items
    .filter((item) => item.id !== product.id)
    .slice(0, 3);

  return (
    <StorefrontShell
      location={store?.address}
      whatsappNumber={store?.whatsapp_number}
      contactNumber={store?.contact_number}
      openingHours={store?.opening_hours}
      showFooter={false}
    >
      <ProductDetailView
        product={product}
        relatedProducts={relatedProducts}
      />
    </StorefrontShell>
  );
}
