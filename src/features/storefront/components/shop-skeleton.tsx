import { Shimmer } from "@/components/ui/shimmer";

export function ShopSkeleton() {
  return (
    <div role="status" className="grid gap-3 md:grid-cols-[200px_1fr] md:gap-10 lg:grid-cols-[228px_1fr]">
      <span className="sr-only">Loading shop</span>
      <div className="hidden space-y-4 md:block">
        <Shimmer className="h-11 rounded" />
        {[1, 2, 3, 4, 5].map((row) => <Shimmer key={row} className="h-4 w-3/4 rounded" />)}
      </div>
      <div className="min-w-0 space-y-3 md:space-y-8">
        <div className="grid grid-cols-2 gap-2 md:hidden">
          <Shimmer className="h-11 rounded" />
          <Shimmer className="h-11 rounded" />
        </div>
        <Shimmer className="h-4 w-32 rounded" />
        <div className="grid grid-cols-2 gap-2.5 md:gap-x-3 md:gap-y-10 lg:grid-cols-3 lg:gap-x-4">
          {[1, 2, 3, 4, 5, 6].map((card) => (
            <div key={card} className="overflow-hidden rounded-xl border border-border bg-card">
              <Shimmer className="aspect-[3/4]" />
              <div className="space-y-2 p-2.5">
                <Shimmer className="h-4 w-4/5 rounded" />
                <div className="flex items-center justify-between gap-2">
                  <Shimmer className="h-5 w-16 rounded" />
                  <Shimmer className="h-9 w-12 rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
