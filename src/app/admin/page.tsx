import Link from "next/link";
import { Boxes, Plus, Tag, Upload } from "lucide-react";
import { requireActiveAdmin } from "@/features/auth/service";
import { getAdminDashboardMetrics } from "@/features/analytics/service";
import { AdminShell } from "@/components/layouts/admin-shell";
import { AdminPageHeader } from "@/components/layouts/admin-page-header";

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
      <div className="space-y-4 md:space-y-6">
        <AdminPageHeader
          title={`Welcome, ${profile.full_name}`}
          description="Store metrics, stock health, and revenue overview."
          breadcrumbs={[{ label: "Home", href: "/admin" }, { label: "Dashboard" }]}
        />

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 lg:gap-4">
          <div className="rounded-xl border border-border bg-card p-3 sm:p-4 lg:p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Actual revenue
            </p>
            <p className="mt-1 text-xl font-bold text-foreground sm:text-2xl">
              ₹{metrics.actualRevenueTotal}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-3 sm:p-4 lg:p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Estimated revenue
            </p>
            <p className="mt-1 text-xl font-bold text-foreground sm:text-2xl">
              ₹{metrics.estimatedRevenueTotal}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-3 sm:p-4 lg:p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Retail valuation
            </p>
            <p className="mt-1 text-xl font-bold text-primary sm:text-2xl">
              ₹{metrics.retailValuation}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {metrics.totalUnitsInStock} units in stock
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-3 sm:p-4 lg:p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Known-cost valuation
            </p>
            <p className="mt-1 text-xl font-bold text-foreground sm:text-2xl">
              ₹{metrics.knownCostValuation}
            </p>
            {metrics.unknownCostVariantCount > 0 ? (
              <p className="mt-0.5 text-xs text-warning">
                Excludes {metrics.unknownCostVariantCount} variant(s) missing cost
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:gap-4">
          <Link
            href="/admin/inventory"
            className="rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-primary md:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Stock alerts
              </h2>
              <span className="text-xs font-medium text-primary">View inventory</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <p className="text-xs text-muted-foreground">Low stock</p>
                <p className="text-lg font-bold text-foreground">{metrics.lowStockCount}</p>
              </div>
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <p className="text-xs text-muted-foreground">Out of stock</p>
                <p className="text-lg font-bold text-foreground">{metrics.outOfStockCount}</p>
              </div>
            </div>
          </Link>

          <div className="rounded-xl border border-border bg-card p-3.5 md:p-5">
            <h2 className="text-base font-semibold text-foreground">
              Quick actions
            </h2>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <Link
                href="/admin/products/new"
                className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-muted/40 sm:text-sm"
              >
                <Plus aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <span>Add product</span>
              </Link>
              <Link
                href="/admin/products?tab=import"
                className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-muted/40 sm:text-sm"
              >
                <Upload aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <span>Import products</span>
              </Link>
              <Link
                href="/admin/inventory"
                className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-muted/40 sm:text-sm"
              >
                <Boxes aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <span>Manage stock</span>
              </Link>
              <Link
                href="/admin/offers"
                className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-muted/40 sm:text-sm"
              >
                <Tag aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <span>Create offer</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
