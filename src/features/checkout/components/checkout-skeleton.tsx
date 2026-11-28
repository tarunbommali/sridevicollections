import { Shimmer } from "@/components/ui/shimmer";

export function CheckoutSkeleton() {
  return (
    <div role="status" className="grid items-start gap-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-8">
      <span className="sr-only">Loading checkout</span>
      <div className="min-w-0 space-y-6">
        <section className="space-y-3">
          <Shimmer className="h-5 w-36 rounded" />
          <div className="space-y-2 rounded-lg border border-border bg-card p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Shimmer className="size-9 shrink-0 rounded-lg" />
                <div className="space-y-1.5">
                  <Shimmer className="h-4 w-28 rounded" />
                  <Shimmer className="h-3.5 w-44 rounded" />
                </div>
              </div>
              <Shimmer className="h-4 w-10 rounded" />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <Shimmer className="h-5 w-32 rounded" />
          <div className="space-y-1.5">
            <Shimmer className="h-4 w-28 rounded" />
            <Shimmer className="h-12 w-full rounded-lg" />
            <Shimmer className="h-3.5 w-56 rounded" />
          </div>
          <div className="space-y-1.5">
            <Shimmer className="h-4 w-28 rounded" />
            <Shimmer className="h-12 w-full rounded-lg" />
          </div>
          <Shimmer className="h-5 w-40 rounded" />
        </section>
      </div>

      <div className="grid min-w-0 gap-3">
        <section className="space-y-3 border-t border-border pt-4 md:rounded-lg md:border md:bg-card md:p-4">
          <div className="flex items-center justify-between gap-3">
            <Shimmer className="h-5 w-32 rounded" />
            <Shimmer className="h-4 w-16 rounded" />
          </div>
          <div className="space-y-2.5 border-b border-border py-2.5">
            <div className="flex justify-between gap-3">
              <div className="space-y-1.5">
                <Shimmer className="h-4 w-44 rounded" />
                <Shimmer className="h-3.5 w-20 rounded" />
              </div>
              <Shimmer className="h-4 w-14 rounded" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <Shimmer className="h-4 w-20 rounded" />
              <Shimmer className="h-4 w-14 rounded" />
            </div>
            <div className="flex justify-between">
              <Shimmer className="h-4 w-24 rounded" />
              <Shimmer className="h-4 w-12 rounded" />
            </div>
          </div>
          <div className="flex justify-between border-t border-border pt-3">
            <Shimmer className="h-5 w-16 rounded" />
            <Shimmer className="h-5 w-20 rounded" />
          </div>
        </section>
        <Shimmer className="h-12 w-full rounded-lg" />
      </div>
    </div>
  );
}
