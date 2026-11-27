import type { ReactNode } from "react";
import { CartProvider } from "@/features/cart/cart-context";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return <CartProvider>{children}</CartProvider>;
}
