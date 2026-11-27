import Link from "next/link";
import { requireActiveAdmin } from "@/features/auth/service";
import { getAdminDashboardMetrics } from "@/features/analytics/service";
import { AdminShell } from "@/components/layouts/admin-shell";

export const instant = false;

export default async function AdminDashboardPage() {
  const { user, profile } = await requireActiveAdmin();
  const metrics = await getAdminDashboardMetrics();

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Welcome, {profile.full_name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Store metrics, stock health, and revenue overview.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-medium uppercase text-muted-foreground">
              Actual Revenue (Entered)
            </p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              ₹{metrics.actualRevenueTotal}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-medium uppercase text-muted-foreground">
              Estimated Revenue (Sold Stock)
            </p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              ₹{metrics.estimatedRevenueTotal}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-medium uppercase text-muted-foreground">
              Retail Valuation
            </p>
            <p className="mt-1 text-2xl font-bold text-primary">
              ₹{metrics.retailValuation}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {metrics.totalUnitsInStock} units in stock
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-medium uppercase text-muted-foreground">
              Known-Cost Valuation
            </p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              ₹{metrics.knownCostValuation}
            </p>
            {metrics.unknownCostVariantCount > 0 ? (
              <p className="mt-1 text-xs text-amber-700">
                Excludes {metrics.unknownCostVariantCount} variant(s) with
                unknown cost
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/admin/inventory"
            className="rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary"
          >
            <h2 className="text-base font-semibold text-foreground">
              Stock Alerts
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {metrics.lowStockCount} low-stock variant(s),{" "}
              {metrics.outOfStockCount} out of stock.
            </p>
          </Link>

          <Link
            href="/admin/settings"
            className="rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary"
          >
            <h2 className="text-base font-semibold text-foreground">
              Store Settings &amp; Delivery
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage WhatsApp ordering toggle, delivery zones, and private QR.
            </p>
          </Link>
        </div>
      </div>
    </AdminShell>
  );
}
