import { Suspense, type ReactNode } from "react";
import { MobileShoppingNav } from "@/features/storefront/components/mobile-shopping";
import { CartProvider } from "@/features/cart/cart-context";
import { OrderConfirmationProvider } from "@/features/checkout/components/order-confirmation";
import { AnnouncementBanner } from "@/features/announcements/announcement-banner";
import { WebsiteShareOfferProvider } from "@/features/storefront/components/website-share-offer-provider";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return <CartProvider><WebsiteShareOfferProvider><OrderConfirmationProvider>
    <div className="[--mobile-nav-height:calc(64px+env(safe-area-inset-bottom))]">
      <AnnouncementBanner />{children}
      <Suspense fallback={null}><MobileShoppingNav /></Suspense>
    </div>
  </OrderConfirmationProvider></WebsiteShareOfferProvider></CartProvider>;
}
