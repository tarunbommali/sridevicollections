import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { ShopSkeleton } from "@/features/storefront/components/shop-skeleton";

export default function ShopLoading() {
  return <StorefrontShell showFooter={false} mobileShopSearch=""><ShopSkeleton /></StorefrontShell>;
}
