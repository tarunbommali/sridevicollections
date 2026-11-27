import { Shimmer } from "@/components/ui/shimmer";

export function CartSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading cart</span>
      <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4">
        <Shimmer className="size-16 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1 space-y-2">
          <Shimmer className="h-5 w-3/4 max-w-48 rounded" />
          <Shimmer className="h-4 w-1/2 max-w-28 rounded" />
        </div>
        <Shimmer className="h-9 w-16 shrink-0 rounded" />
      </div>
      <Shimmer className="h-11 w-full rounded-lg" />
      <div className="space-y-3 rounded-xl border border-border bg-card p-4">
        <Shimmer className="h-4 w-28 rounded" />
        <Shimmer className="h-5 w-40 rounded" />
      </div>
    </div>
  );
}
