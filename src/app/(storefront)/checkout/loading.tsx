import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { LocalizedText } from "@/components/shared/localized-text";
import { CheckoutSkeleton } from "@/features/checkout/components/checkout-skeleton";

export default function CheckoutLoading() {
  return (
    <StorefrontShell showFooter={false} showSearch={false}>
      <h1 className="sr-only"><LocalizedText section="checkout" field="title" /></h1>
      <Breadcrumb items={[
        { label: <LocalizedText section="nav" field="cart" />, href: "/cart" },
        { label: <LocalizedText section="nav" field="checkout" /> },
      ]} />
      <CheckoutSkeleton />
    </StorefrontShell>
  );
}
