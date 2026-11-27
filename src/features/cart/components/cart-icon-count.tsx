"use client";

import { ShoppingBag } from "lucide-react";
import { useCart } from "@/features/cart/cart-context";

export function CartIconCount({ className = "size-4" }: { className?: string }) {
  const { state, hydrated } = useCart();
  const count = new Set(state.items.map((item) =>
    item.productId ? `product:${item.productId}` : `variant:${item.variantId}`,
  )).size;

  return (
    <span className="relative inline-flex shrink-0 items-center">
      <ShoppingBag aria-hidden="true" className={className} />
      {hydrated && count > 0 && (
        <>
          <span
            aria-hidden="true"
            className="absolute -right-2 -top-2 min-w-4 rounded-full bg-primary px-1 text-center text-[length:var(--storefront-badge-size,10px)] font-semibold leading-4 text-primary-foreground md:static md:ml-1"
          >
            {count}
          </span>
          <span className="sr-only">({count} {count === 1 ? "item" : "items"})</span>
        </>
      )}
    </span>
  );
}
