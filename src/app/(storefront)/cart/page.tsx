import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { LocalizedText } from "@/components/shared/localized-text";
import { CartView } from "@/features/cart/components/cart-view";
import { getPublicStoreInfo } from "@/features/storefront/service";

export const instant = false;

export default async function CartPage() {
  const store = await getPublicStoreInfo();

  return (
    <StorefrontShell location={store?.address} whatsappNumber={store?.whatsapp_number} showFooter={false}>
      <h1 className="sr-only"><LocalizedText section="nav" field="cart" /></h1>
      <Breadcrumb items={[{ label: <LocalizedText section="nav" field="cart" /> }]} />
      <CartView />
    </StorefrontShell>
  );
}
