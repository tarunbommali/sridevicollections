import type { ReactNode } from "react";
import { CartProvider } from "@/features/cart/cart-context";
import { OrderConfirmationProvider } from "@/features/checkout/components/order-confirmation";
import { AnnouncementBanner } from "@/features/announcements/announcement-banner";
import { WebsiteShareOfferProvider } from "@/features/storefront/components/website-share-offer-provider";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return <CartProvider><WebsiteShareOfferProvider><OrderConfirmationProvider>
    <AnnouncementBanner />{children}
  </OrderConfirmationProvider></WebsiteShareOfferProvider></CartProvider>;
}
