import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { CartView } from "@/features/cart/components/cart-view";
import { getPublicStoreInfo } from "@/features/storefront/service";

export const instant = false;

export default async function CartPage() {
  const store = await getPublicStoreInfo();

  return (
    <StorefrontShell location={store?.address} whatsappNumber={store?.whatsapp_number} showFooter={false}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Your Cart</h1>
        <CartView />
      </div>
    </StorefrontShell>
  );
}
