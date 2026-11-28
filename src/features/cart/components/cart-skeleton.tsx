import { Shimmer } from "@/components/ui/shimmer";

export function CartSkeleton() {
  return (
    <div role="status" className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-6">
      <span className="sr-only">Loading cart</span>
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {[1, 2].map((row) => (
          <div key={row} className="flex flex-wrap items-center justify-between gap-3 p-3 md:p-4">
            <div className="flex min-w-0 flex-1 basis-full items-start gap-3 md:basis-56">
              <Shimmer className="size-16 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Shimmer className="h-4 w-3/4 max-w-48 rounded" />
                <Shimmer className="h-3.5 w-1/3 max-w-24 rounded" />
                <Shimmer className="h-4 w-20 rounded" />
              </div>
            </div>
            <div className="flex w-full items-center gap-2 md:w-auto">
              <Shimmer className="h-11 w-28 rounded-lg" />
              <Shimmer className="size-11 shrink-0 rounded-lg" />
              <Shimmer className="ml-auto h-5 w-16 rounded md:ml-2" />
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-4">
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <Shimmer className="h-4 w-28 rounded" />
          <div className="flex gap-2">
            <Shimmer className="h-11 flex-1 rounded-lg" />
            <Shimmer className="h-11 w-20 shrink-0 rounded-lg" />
          </div>
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <Shimmer className="h-4 w-28 rounded" />
          <div className="flex justify-between">
            <Shimmer className="h-4 w-24 rounded" />
            <Shimmer className="h-4 w-16 rounded" />
          </div>
          <div className="flex justify-between">
            <Shimmer className="h-4 w-20 rounded" />
            <Shimmer className="h-4 w-14 rounded" />
          </div>
          <div className="border-t border-border pt-3">
            <div className="flex justify-between">
              <Shimmer className="h-5 w-24 rounded" />
              <Shimmer className="h-5 w-20 rounded" />
            </div>
          </div>
          <Shimmer className="hidden h-12 w-full rounded-lg md:block" />
        </div>
      </div>
    </div>
  );
}
