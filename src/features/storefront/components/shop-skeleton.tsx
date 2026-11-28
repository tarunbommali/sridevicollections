import { Shimmer } from "@/components/ui/shimmer";

export function ShopSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading shop</span>
      <div className="shop-product-grid">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((card) => (
          <div key={card} className="overflow-hidden rounded-[10px] border border-border bg-card md:rounded-xl">
            <Shimmer className="aspect-square w-full" />
            <div className="space-y-2 p-2.5 lg:p-3">
              <div className="space-y-1.5">
                <Shimmer className="h-4 w-4/5 rounded" />
                <Shimmer className="h-3.5 w-1/2 rounded lg:hidden" />
              </div>
              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                <div className="space-y-1">
                  <Shimmer className="h-5 w-16 rounded" />
                  <Shimmer className="h-3 w-12 rounded" />
                </div>
                <Shimmer className="size-11 shrink-0 rounded-lg" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
