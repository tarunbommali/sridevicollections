import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { LocalizedText } from "@/components/shared/localized-text";
import { CartSkeleton } from "@/features/cart/components/cart-skeleton";

export default function CartLoading() {
  return (
    <StorefrontShell showFooter={false}>
      <h1 className="sr-only"><LocalizedText section="nav" field="cart" /></h1>
      <Breadcrumb items={[{ label: <LocalizedText section="nav" field="cart" /> }]} />
      <CartSkeleton />
    </StorefrontShell>
  );
}
