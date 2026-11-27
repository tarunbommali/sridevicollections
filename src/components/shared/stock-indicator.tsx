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
      <span className="inline-flex rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive">
        Sold out
      </span>
    );
  }

  if (availableStock <= lowStockThreshold) {
    return (
      <span className="inline-flex rounded-full bg-warning/10 px-2.5 py-0.5 text-xs font-medium text-warning">
        Only {availableStock} left{sellingUnit ? ` (${sellingUnit})` : ""}
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-medium text-success-text">
      {availableStock} in stock{sellingUnit ? ` (${sellingUnit})` : ""}
    </span>
  );
}
