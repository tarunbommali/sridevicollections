import { Suspense } from "react";
import { notFound, unstable_rethrow } from "next/navigation";
import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { ProductDetailView } from "@/features/storefront/components/product-detail-view";
import { ProductRecommendations } from "@/features/storefront/components/product-recommendations";
import { listProductRecommendations } from "@/features/storefront/recommendations";
import {
  getPublicProductBySlug,
  getPublicStoreInfo,
  type PublicProductDetail,
} from "@/features/storefront/service";

export const instant = false;

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, store] = await Promise.all([
    getPublicProductBySlug(slug),
    getPublicStoreInfo(),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <StorefrontShell
      location={store?.address}
      whatsappNumber={store?.whatsapp_number}
      contactNumber={store?.contact_number}
      openingHours={store?.opening_hours}
      showFooter={false}
    >
      <ProductDetailView key={product.id} product={product}>
        <Suspense fallback={null}>
          <Recommendations product={product} />
        </Suspense>
      </ProductDetailView>
    </StorefrontShell>
  );
}

async function Recommendations({ product }: { product: PublicProductDetail }) {
  const recommendations = await listProductRecommendations(product).catch((error: unknown) => {
    unstable_rethrow(error);
    console.error("Unable to load product recommendations", error);
    return null;
  });
  if (!recommendations) return null;
  return <ProductRecommendations {...recommendations} categorySlug={product.categorySlug} />;
}
