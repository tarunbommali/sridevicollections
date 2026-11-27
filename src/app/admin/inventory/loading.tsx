import { Shimmer } from "@/components/ui/shimmer";

export default function LoadingInventory() {
  return <main role="status" className="mx-auto max-w-5xl space-y-3 px-4 py-6">
    <p className="mb-4 text-sm text-muted-foreground">Loading inventory…</p>
    {Array.from({ length: 6 }, (_, index) => <Shimmer key={index} className="h-12 rounded-md" />)}
  </main>;
}
