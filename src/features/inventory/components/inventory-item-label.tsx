import { Package } from "lucide-react";
import type { InventoryItemSummary } from "@/features/inventory/service";

export function InventoryItemLabel({ item }: { item: InventoryItemSummary }) {
  return (
    <span className="flex min-w-0 items-center gap-3 text-left">
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground">
        {item.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.thumbnailUrl} alt="" width={40} height={40} loading="lazy" className="size-10 object-cover" />
        ) : <Package aria-hidden="true" className="size-4" />}
      </span>
      <span className="min-w-0 wrap-anywhere">
        <span className="block font-medium">{item.productName}</span>
        {item.variantName.trim().toLowerCase() !== "default" && (
          <span className="block text-xs text-muted-foreground">{item.variantName}</span>
        )}
      </span>
    </span>
  );
}
