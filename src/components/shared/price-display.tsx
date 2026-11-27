import { getDisplayDiscount } from "@/features/pricing/engine";

interface PriceDisplayProps {
  effectivePrice: number;
  basePrice: number;
  originalPrice?: number | null;
  discountName?: string | null;
}

export function PriceDisplay({
  effectivePrice,
  basePrice,
  originalPrice,
  discountName,
}: PriceDisplayProps) {
  const { referencePrice, savingsPerUnit, percentOff } = getDisplayDiscount(
    basePrice, effectivePrice, originalPrice,
  );

  return (
    <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
      <span className="text-base font-semibold text-foreground">
        ₹{effectivePrice}
      </span>
      {savingsPerUnit > 0 ? (
        <span className="text-xs text-muted-foreground">
          {originalPrice === referencePrice ? "MRP " : ""}
          <s>₹{referencePrice}</s>
        </span>
      ) : null}
      {percentOff > 0 && (
        <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-primary">
          {percentOff}% off
        </span>
      )}
      {discountName ? (
        <span className="bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
          {discountName}
        </span>
      ) : null}
    </div>
  );
}

