import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { LocalizedText } from "@/components/shared/localized-text";
import { CheckoutView } from "@/features/checkout/components/checkout-view";
import { listPublicDeliveryZones } from "@/features/delivery/service";
import { getPublicStoreInfo } from "@/features/storefront/service";

export const instant = false;

export default async function CheckoutPage() {
  const [store, zones] = await Promise.all([
    getPublicStoreInfo(),
    listPublicDeliveryZones(),
  ]);

  return (
    <StorefrontShell location={store?.address} showFooter={false} showSearch={false}>
      <div className="mx-auto max-w-4xl">
        <h1 className="sr-only"><LocalizedText section="checkout" field="title" /></h1>
        <Breadcrumb items={[
          { label: <LocalizedText section="nav" field="cart" />, href: "/cart" },
          { label: <LocalizedText section="nav" field="checkout" /> },
        ]} />
        <CheckoutView
          zones={zones}
          pickupEnabled={store?.pickup_enabled ?? true}
          homeDeliveryEnabled={store?.home_delivery_enabled ?? false}
          orderingEnabled={store?.ordering_enabled ?? false}
        />
      </div>
    </StorefrontShell>
  );
}
