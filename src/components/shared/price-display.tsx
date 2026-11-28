import { getDisplayDiscount } from "@/features/pricing/engine";

interface PriceDisplayProps {
  effectivePrice: number;
  basePrice: number;
  originalPrice?: number | null;
  discountName?: string | null;
  discountPercentLabel?: string;
  savingsLabel?: string;
}

export function PriceDisplay({
  effectivePrice,
  basePrice,
  originalPrice,
  discountName,
  discountPercentLabel = "{percent}% off",
  savingsLabel,
}: PriceDisplayProps) {
  const { referencePrice, savingsPerUnit, percentOff } = getDisplayDiscount(
    basePrice, effectivePrice, originalPrice,
  );

  return (
    <div className="flex flex-wrap items-baseline gap-2 tabular-nums lg:gap-x-3">
      {percentOff > 0 && (
        <span className="text-xs font-semibold text-success-text">
          {discountPercentLabel.replace("{percent}", String(percentOff))}
        </span>
      )}
      {savingsPerUnit > 0 ? (
        <span className="text-xs text-muted-foreground lg:text-[14px] xl:text-[16px]">
          {originalPrice === referencePrice ? "MRP " : ""}
          <s>₹{referencePrice}</s>
        </span>
      ) : null}
      <span className="text-base font-semibold text-foreground lg:text-[26px] lg:leading-tight xl:text-[28px]">
        ₹{effectivePrice}
      </span>
      {savingsLabel && savingsPerUnit > 0 && (
        <span className="hidden text-sm font-semibold text-primary lg:inline">
          {savingsLabel.replace("{amount}", `₹${savingsPerUnit}`)}
        </span>
      )}
      {discountName ? (
        <span className="text-xs font-medium text-muted-foreground">
          {discountName}
        </span>
      ) : null}
    </div>
  );
}

