import { Shimmer } from "@/components/ui/shimmer";
import { StorefrontShell } from "@/components/layouts/storefront-shell";

export default function LoadingProduct() {
  return (
    <StorefrontShell showFooter={false}>
      <div role="status" className="space-y-8 max-lg:-mx-4 max-lg:bg-card max-lg:px-4 max-lg:pb-6 lg:space-y-12">
        <span className="sr-only">Loading product</span>
        <div>
          <div className="flex min-h-10 items-center gap-2 py-2">
            <Shimmer className="h-3.5 w-12 rounded" />
            <Shimmer className="h-3.5 w-20 rounded" />
            <Shimmer className="h-3.5 w-32 rounded" />
          </div>
          <div className="product-detail-layout">
            <div className="min-w-0">
              <Shimmer className="aspect-square w-full max-lg:max-h-svh" />
            </div>
            <div className="min-w-0 space-y-4 self-start">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2">
                <Shimmer className="h-4 w-24 rounded" />
                <Shimmer className="col-start-2 row-span-2 row-start-1 size-10 rounded-lg" />
                <Shimmer className="col-start-1 h-7 w-4/5 rounded" />
              </div>
              <div className="flex items-baseline gap-2 pb-2">
                <Shimmer className="h-7 w-24 rounded" />
                <Shimmer className="h-4 w-16 rounded" />
              </div>
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex flex-wrap gap-2">
                  <Shimmer className="h-10 w-24 rounded-lg" />
                  <Shimmer className="h-10 w-24 rounded-lg" />
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <Shimmer className="h-11 w-32 rounded-lg" />
                  <Shimmer className="h-11 flex-1 rounded-lg lg:max-w-52" />
                </div>
              </div>
              <div className="space-y-2 border-t border-border pt-4">
                <Shimmer className="h-4 w-28 rounded" />
                <Shimmer className="h-3.5 w-full rounded" />
                <Shimmer className="h-3.5 w-5/6 rounded" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </StorefrontShell>
  );
}
