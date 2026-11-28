import { Shimmer } from "@/components/ui/shimmer";
import { StorefrontShell } from "@/components/layouts/storefront-shell";

export default function LoadingProduct() {
  return <StorefrontShell showFooter={false}>
    <div role="status" className="product-detail-layout max-lg:-mx-4 max-lg:bg-card max-lg:px-4 max-lg:pb-6">
      <span className="sr-only">Loading product</span>
      <Shimmer className="aspect-square w-full max-lg:max-h-svh" />
      <div className="space-y-4">
        <Shimmer className="h-4 w-24 rounded" />
        <Shimmer className="h-8 w-3/4 rounded" />
        <Shimmer className="h-6 w-24 rounded" />
        <div className="border-t border-border pt-4">
          <Shimmer className="h-11 w-48 rounded" />
        </div>
      </div>
    </div>
  </StorefrontShell>;
}
