import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { CartSkeleton } from "@/features/cart/components/cart-skeleton";

export default function CartLoading() {
  return (
    <StorefrontShell showFooter={false}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Your Cart</h1>
        <CartSkeleton />
      </div>
    </StorefrontShell>
  );
}
