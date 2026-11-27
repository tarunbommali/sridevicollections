import { createClient } from "@/lib/server";
import { readAllPages } from "@/lib/supabase/pagination";

export interface DashboardMetrics {
  actualRevenueTotal: number;
  estimatedRevenueTotal: number;
  retailValuation: number;
  knownCostValuation: number;
  unknownCostVariantCount: number;
  unknownCostUnits: number;
  totalUnitsInStock: number;
  lowStockCount: number;
  outOfStockCount: number;
}

/**
 * Computes dashboard metrics with strict separation of actual vs. estimated revenue (T31)
 * and without treating unknown purchase_cost as ₹0 (T32).
 */
export function computeDashboardMetrics(params: {
  revenueEntries: Array<{ amount: number; voided_at: string | null }>;
  soldMovements: Array<{ sale_amount: number | null }>;
  variants: Array<{
    stock_quantity: number | null;
    selling_price: number | null;
    purchase_cost: number | null;
    low_stock_threshold: number;
    is_active: boolean;
  }>;
}): DashboardMetrics {
  const actualRevenueTotal = params.revenueEntries
    .filter((entry) => entry.voided_at === null)
    .reduce((sum, entry) => sum + Number(entry.amount), 0);

  const estimatedRevenueTotal = params.soldMovements.reduce(
    (sum, mov) => sum + Number(mov.sale_amount ?? 0),
    0,
  );

  let retailValuation = 0;
  let knownCostValuation = 0;
  let unknownCostVariantCount = 0;
  let unknownCostUnits = 0;
  let totalUnitsInStock = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const v of params.variants) {
    if (!v.is_active || v.stock_quantity === null) continue;
    const qty = v.stock_quantity;
    totalUnitsInStock += qty;
    if (v.selling_price !== null) retailValuation += qty * v.selling_price;

    if (v.purchase_cost === null) {
      unknownCostVariantCount += 1;
      unknownCostUnits += qty;
    } else {
      knownCostValuation += qty * v.purchase_cost;
    }

    if (qty === 0) {
      outOfStockCount += 1;
    } else if (qty <= v.low_stock_threshold) {
      lowStockCount += 1;
    }
  }

  return {
    actualRevenueTotal,
    estimatedRevenueTotal,
    retailValuation,
    knownCostValuation,
    unknownCostVariantCount,
    unknownCostUnits,
    totalUnitsInStock,
    lowStockCount,
    outOfStockCount,
  };
}

export async function getAdminDashboardMetrics(): Promise<DashboardMetrics> {
  const supabase = await createClient();
  const [revenueEntries, soldMovements, variants] = await Promise.all([
    readAllPages(
      (start, end) =>
        supabase
          .from("revenue_entries")
          .select("amount, voided_at")
          .order("id")
          .range(start, end),
      "Failed to load dashboard metrics.",
    ),
    readAllPages(
      (start, end) =>
        supabase
          .from("stock_movements")
          .select("sale_amount")
          .eq("reason", "sold")
          .order("id")
          .range(start, end),
      "Failed to load dashboard metrics.",
    ),
    readAllPages(
      (start, end) =>
        supabase
          .from("product_variants")
          .select(
            "stock_quantity, selling_price, purchase_cost, low_stock_threshold, is_active",
          )
          .order("id")
          .range(start, end),
      "Failed to load dashboard metrics.",
    ),
  ]);

  return computeDashboardMetrics({
    revenueEntries,
    soldMovements,
    variants,
  });
}
