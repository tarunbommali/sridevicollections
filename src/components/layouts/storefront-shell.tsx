import { brand } from "@/lib/brand";
import Image from "next/image";
import Link from "next/link";
import { MapPin, MessageCircle } from "lucide-react";
import { FooterStoreMap } from "./footer-store-map";
import { MobileShoppingNav } from "@/features/storefront/components/mobile-shopping";
import { CartIconCount } from "@/features/cart/components/cart-icon-count";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { LocalizedText } from "@/components/shared/localized-text";
import { SearchModal } from "@/components/shared/search-modal";
import { MobileSearch } from "@/components/shared/mobile-search";
import { StoreInformationLinks } from "@/features/store-information/store-information-links";
import { storefront } from "@/config/storefront";
import { buildWhatsAppUrl } from "@/features/whatsapp/message";

interface StorefrontShellProps {
  location?: string;
  contactNumber?: string | null;
  openingHours?: string | null;
  whatsappNumber?: string | null;
  showFooter?: boolean;
  browsingCategories?: boolean;
  mobileShopSearch?: string;
  children: React.ReactNode;
}

function StorefrontWordmark() {
  return (
    <span className="storefront-wordmark inline-flex flex-col text-primary">
      <span className="text-[1.625rem] font-semibold leading-none [font-variation-settings:'opsz'_12] md:text-3xl">
        {brand.shortName.toUpperCase()}
      </span>
      <span className="mt-1 flex justify-between text-[0.625rem] font-semibold leading-none [font-variation-settings:'opsz'_8] md:text-xs">
        {Array.from("COLLECTIONS", (letter, index) => (
          <span key={index}>{letter}</span>
        ))}
      </span>
    </span>
  );
}

export function StorefrontShell({
  location = storefront.location.shortAddress,
  contactNumber,
  openingHours,
  whatsappNumber,
  showFooter = true,
  browsingCategories = false,
  mobileShopSearch,
  children,
}: StorefrontShellProps) {
  const parts = location.split(",").map((part) => part.trim().toLowerCase());
  const mapAddress = parts.join(", ") === storefront.location.shortAddress.toLowerCase()
    ? storefront.location.fullAddress
    : location;
  const mapQuery = encodeURIComponent(mapAddress);
  const contactHref = whatsappNumber && /\d/.test(whatsappNumber)
    ? buildWhatsAppUrl(whatsappNumber)
    : null;
  const mapEmbedUrl = storefront.maps.embedUrl || `https://www.google.com/maps?q=${mapQuery}&output=embed`;
  const mapDirectionsUrl = storefront.maps.directionsUrl || `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;

  return (
    <div className={`storefront min-h-screen bg-background [--mobile-nav-height:calc(3.5rem+1px+env(safe-area-inset-bottom))] ${showFooter ? "" : "pb-[var(--mobile-nav-height)] md:pb-0"}`}>
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto grid h-16 max-w-[1280px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 md:h-20 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-4 md:px-10">
          <Link href="/" aria-label={brand.name + ", " + location} className="col-start-1 row-start-1 inline-flex min-h-11 w-max items-center gap-2 md:gap-3">
            {/* Crop the transparent margins so the visible logo centers with the text. */}
            <span className="relative h-[39px] w-[30px] shrink-0 overflow-hidden md:h-[50px] md:w-[38px]">
              <Image src="/main-logo.png" alt="" width={56} height={56} className="absolute top-0 left-0 size-11 max-w-none -translate-x-[19.5%] -translate-y-[8.4%] md:size-14" />
            </span>
            <StorefrontWordmark />
          </Link>

          <nav
            aria-label="Storefront navigation"
            className="col-start-2 row-start-1 hidden items-center gap-5 md:flex lg:gap-7"
          >
            <Link
              href="/"
              className="type-nav font-medium text-foreground transition-colors hover:text-primary"
            >
              <LocalizedText section="nav" field="home" />
            </Link>
            <Link
              href="/shop"
              className="type-nav font-medium text-foreground transition-colors hover:text-primary"
            >
              <LocalizedText section="shopping" field="shop" />
            </Link>
            <Link
              href="/cart"
              className="type-nav inline-flex items-center gap-2 whitespace-nowrap pr-1 font-medium text-foreground transition-colors hover:text-primary"
            >
              <LocalizedText section="nav" field="cart" />
              <CartIconCount />
            </Link>
          </nav>

          <div className="col-start-2 row-start-1 flex items-center gap-2 justify-self-end md:col-start-3">
            {mobileShopSearch === undefined && <MobileSearch />}
            <SearchModal />
            <LanguageSwitcher />
          </div>
        </div>
        {mobileShopSearch !== undefined && <MobileSearch key={mobileShopSearch} initialQuery={mobileShopSearch} />}
      </header>

      <main className="mx-auto w-full max-w-[1280px] px-4 py-4 md:px-10 md:py-8">
        {children}
      </main>

      {showFooter && (
        <footer
          id="contact"
          className="mt-8 border-t border-border bg-card md:mt-16 pb-[var(--mobile-nav-height)] text-sm text-muted-foreground md:pb-0"
        >
          <div className="mx-auto grid max-w-[1280px] gap-6 px-4 py-6 md:grid-cols-12 md:gap-x-10 md:px-10 md:py-8">
            <div className="min-w-0 md:col-span-6">
              <section aria-labelledby="footer-store-heading" className="space-y-3 rounded-xl border border-border bg-background p-4">
                <h2 id="footer-store-heading" className="text-xl font-semibold text-foreground">
                  <LocalizedText section="footer" field="visit" />
                </h2>
                <div className="flex items-start gap-2">
                  <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                  <address className="min-w-0 break-words not-italic">{mapAddress}</address>
                </div>
                <div className={contactHref ? "grid grid-cols-2 gap-2" : "grid"}>
                  <a href={mapDirectionsUrl} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-2 py-2 text-center font-medium text-primary-foreground">
                    <Image src="/google-maps.svg" alt="" width={20} height={20} className="shrink-0 rounded-sm bg-white p-0.5" />
                    <LocalizedText section="footer" field="directions" />
                  </a>
                  {contactHref && (
                    <a href={contactHref} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-green-700/40 px-2 py-2 text-center font-medium text-green-800">
                      <MessageCircle aria-hidden="true" className="size-4 shrink-0" />
                      WhatsApp
                    </a>
                  )}
                </div>
                <div className="hidden min-h-52 md:block">
                  <FooterStoreMap src={mapEmbedUrl} />
                </div>
                {contactNumber && contactNumber.replace(/\D/g, "") !== whatsappNumber?.replace(/\D/g, "") && (
                  <p className="text-foreground">{contactNumber}</p>
                )}
                {openingHours && <p><LocalizedText section="footer" field="hours" />: {openingHours}</p>}
              </section>
            </div>
  
            <div className="grid grid-cols-2 gap-8 md:col-span-6">
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  <LocalizedText section="nav" field="help" />
                </p>
                <ul className="space-y-2.5 text-sm">
                  <li>
                    <Link href="/checkout" className="hover:text-primary">
                      <LocalizedText section="nav" field="pickupDelivery" />
                    </Link>
                  </li>
                  <li>
                    <Link href="/admin/login" className="hover:text-primary">
                      <LocalizedText section="nav" field="adminPortal" />
                    </Link>
                  </li>
                </ul>
              </div>
              <StoreInformationLinks />
            </div>
            <p className="text-xs md:col-span-12"><LocalizedText section="footer" field="description" /></p>
          </div>
        </footer>
      )}

      <MobileShoppingNav browsingCategories={browsingCategories} />
    </div>
  );
}
