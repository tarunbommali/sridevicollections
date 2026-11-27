import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { LocalizedText } from "@/components/shared/localized-text";
import { ShopSkeleton } from "@/features/storefront/components/shop-skeleton";

export default function ShopLoading() {
  const label = <LocalizedText section="shopping" field="shop" />;
  return (
    <StorefrontShell showFooter={false} mobileShopSearch="">
      <h1 className="sr-only">{label}</h1>
      <Breadcrumb items={[{ label }]} />
      <ShopSkeleton />
    </StorefrontShell>
  );
}
