import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { LocalizedText } from "@/components/shared/localized-text";
import { ShopSkeleton } from "@/features/storefront/components/shop-skeleton";
import { Shimmer } from "@/components/ui/shimmer";

export default function ShopLoading() {
  const label = <LocalizedText section="shopping" field="shop" />;
  return (
    <StorefrontShell showFooter={false}>
      <Breadcrumb items={[{ label }]} />
      <h1 className="sr-only">{label}</h1>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <Shimmer className="hidden h-64 rounded-lg lg:block" />
        <div className="min-w-0 space-y-3">
          <div className="flex min-h-11 items-center justify-between lg:min-h-8">
            <Shimmer className="h-4 w-24 rounded" />
            <Shimmer className="h-11 w-24 rounded-lg lg:hidden" />
          </div>
          <ShopSkeleton />
        </div>
      </div>
    </StorefrontShell>
  );
}
