import { Shimmer } from "@/components/ui/shimmer";

export default function LoadingInventory() {
  return (
    <main role="status" className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <span className="sr-only">Loading inventory</span>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Shimmer className="h-7 w-40 rounded" />
        <div className="flex gap-2">
          <Shimmer className="h-10 w-56 rounded-lg" />
          <Shimmer className="h-10 w-32 rounded-lg" />
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid grid-cols-5 gap-3 border-b border-border bg-muted/40 px-4 py-3">
          {[1, 2, 3, 4, 5].map((col) => (
            <Shimmer key={col} className="h-4 w-20 rounded" />
          ))}
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="grid grid-cols-5 items-center gap-3 px-4 py-3">
              <Shimmer className="h-4 w-3/4 rounded" />
              <Shimmer className="h-4 w-20 rounded" />
              <Shimmer className="h-4 w-16 rounded" />
              <Shimmer className="h-6 w-16 rounded-full" />
              <Shimmer className="h-8 w-20 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
