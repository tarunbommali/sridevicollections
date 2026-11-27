import { Shimmer } from "@/components/ui/shimmer";
import { StorefrontShell } from "@/components/layouts/storefront-shell";

export default function LoadingProduct() {
  return <StorefrontShell showFooter={false}>
    <div role="status" className="grid gap-6 md:grid-cols-2">
      <span className="sr-only">Loading product</span>
      <Shimmer className="aspect-square rounded-lg" />
      <div className="space-y-4">
        <Shimmer className="h-8 w-3/4 rounded" />
        <Shimmer className="h-6 w-24 rounded" />
        <Shimmer className="h-16 rounded" />
        <Shimmer className="h-11 w-48 rounded" />
      </div>
    </div>
  </StorefrontShell>;
}
