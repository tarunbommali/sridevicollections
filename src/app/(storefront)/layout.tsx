import type { ReactNode } from "react";
import { CartProvider } from "@/features/cart/cart-context";
import { OrderConfirmationProvider } from "@/features/checkout/components/order-confirmation";
import { AnnouncementBanner } from "@/features/announcements/announcement-banner";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return <CartProvider><OrderConfirmationProvider><AnnouncementBanner />{children}</OrderConfirmationProvider></CartProvider>;
}
