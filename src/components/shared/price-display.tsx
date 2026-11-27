import { getDisplayDiscount } from "@/features/pricing/engine";

interface PriceDisplayProps {
  effectivePrice: number;
  basePrice: number;
  originalPrice?: number | null;
  discountName?: string | null;
  showDiscountPercent?: boolean;
  savingsLabel?: string;
}

export function PriceDisplay({
  effectivePrice,
  basePrice,
  originalPrice,
  discountName,
  showDiscountPercent = true,
  savingsLabel,
}: PriceDisplayProps) {
  const { referencePrice, savingsPerUnit, percentOff } = getDisplayDiscount(
    basePrice, effectivePrice, originalPrice,
  );

  return (
    <div className="flex flex-wrap items-baseline gap-2 tabular-nums lg:gap-x-3">
      <span className="text-base font-semibold text-primary lg:text-[26px] lg:leading-tight xl:text-[28px]">
        ₹{effectivePrice}
      </span>
      {savingsPerUnit > 0 ? (
        <span className="text-xs text-muted-foreground lg:text-[14px] xl:text-[16px]">
          {originalPrice === referencePrice ? "MRP " : ""}
          <s>₹{referencePrice}</s>
        </span>
      ) : null}
      {savingsLabel && savingsPerUnit > 0 && (
        <span className="hidden text-sm font-semibold text-primary lg:inline">
          {savingsLabel.replace("{amount}", `₹${savingsPerUnit}`)}
        </span>
      )}
      {showDiscountPercent && percentOff > 0 && (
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

