import { Shimmer } from "@/components/ui/shimmer";

export function ShopSkeleton() {
  return (
    <div role="status" className="shop-layout">
      <span className="sr-only">Loading shop</span>
      <div className="hidden space-y-4 lg:block">
        <Shimmer className="h-11 rounded" />
        {[1, 2, 3, 4, 5].map((row) => <Shimmer key={row} className="h-4 w-3/4 rounded" />)}
      </div>
      <div className="min-w-0 space-y-3 lg:space-y-4">
        <div className="grid grid-cols-2 gap-2 lg:hidden">
          <Shimmer className="h-11 rounded" />
          <Shimmer className="h-11 rounded" />
        </div>
        <Shimmer className="h-4 w-32 rounded" />
        <div className="shop-product-grid">
          {[1, 2, 3, 4, 5, 6].map((card) => (
            <div key={card} className="overflow-hidden rounded-[10px] border border-border bg-card md:rounded-xl">
              <Shimmer className="aspect-square" />
              <div className="p-2.5 lg:p-3">
                <div className="h-9 lg:h-5">
                  <Shimmer className="h-4 w-4/5 rounded" />
                </div>
                <div className="mt-1 flex items-center justify-between gap-1.5">
                  <Shimmer className="h-5 w-16 rounded" />
                  <Shimmer className="size-11 shrink-0 rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
