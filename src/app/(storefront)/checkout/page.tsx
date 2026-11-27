import { StorefrontShell } from "@/components/layouts/storefront-shell";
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
    <StorefrontShell location={store?.address} whatsappNumber={store?.whatsapp_number}>
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold text-foreground">
          WhatsApp Checkout
        </h1>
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
