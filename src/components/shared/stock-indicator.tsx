interface StockIndicatorProps {
  availableStock: number;
  lowStockThreshold: number;
  isExpired?: boolean;
  sellingUnit?: string;
}

export function StockIndicator({
  availableStock,
  lowStockThreshold,
  isExpired = false,
  sellingUnit,
}: StockIndicatorProps) {
  if (isExpired || availableStock <= 0) {
    return (
      <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
        Sold out
      </span>
    );
  }

  if (availableStock <= lowStockThreshold) {
    return (
      <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
        Only {availableStock} left{sellingUnit ? ` (${sellingUnit})` : ""}
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
      {availableStock} in stock{sellingUnit ? ` (${sellingUnit})` : ""}
    </span>
  );
}
