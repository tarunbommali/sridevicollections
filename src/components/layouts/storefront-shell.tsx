import { brand } from "@/lib/brand";
import Link from "next/link";
import { MobileCategoryStrip, MobileShoppingNav } from "@/features/storefront/components/mobile-shopping";
import { CartIconCount } from "@/features/cart/components/cart-icon-count";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { LocalizedText } from "@/components/shared/localized-text";
import { SearchModal } from "@/components/shared/search-modal";
import { StoreInformationLinks } from "@/features/store-information/store-information-links";
import { storefront } from "@/config/storefront";
import { buildWhatsAppUrl } from "@/features/whatsapp/message";

interface StorefrontShellProps {
  location?: string;
  contactNumber?: string | null;
  openingHours?: string | null;
  whatsappNumber?: string | null;
  showFooter?: boolean;
  mobileCategories?: Array<{ id: string; name: string; slug: string }>;
  selectedCategory?: string;
  browsingCategories?: boolean;
  children: React.ReactNode;
}

function StorefrontWordmark({ location, compact = false }: { location: string; compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label={`${brand.name}, ${location}`}
      className="storefront-wordmark inline-flex min-h-11 shrink-0 flex-col justify-center text-primary"
    >
      <span className={`${compact ? "text-base md:text-3xl" : "text-3xl"} font-semibold leading-none [font-variation-settings:'opsz'_12]`}>
        {brand.shortName.toUpperCase()}
      </span>
      <span className={`mt-1 flex justify-between ${compact ? "text-[0.55rem] md:text-xs" : "text-xs"} font-semibold leading-none [font-variation-settings:'opsz'_8]`}>
        {Array.from("COLLECTIONS", (letter, index) => (
          <span key={index}>{letter}</span>
        ))}
      </span>
    </Link>
  );
}

export function StorefrontShell({
  location = storefront.location.shortAddress,
  contactNumber,
  openingHours,
  whatsappNumber,
  showFooter = true,
  mobileCategories,
  selectedCategory,
  browsingCategories = false,
  children,
}: StorefrontShellProps) {
  const parts = location.split(",").map((part) => part.trim().toLowerCase());
  const mapAddress = parts.join(", ") === storefront.location.shortAddress.toLowerCase()
    ? storefront.location.fullAddress
    : location;
  const mapQuery = encodeURIComponent(mapAddress);
  const contactHref = whatsappNumber && /\d/.test(whatsappNumber)
    ? buildWhatsAppUrl(whatsappNumber)
    : "/#contact";
  const mapEmbedUrl = storefront.maps.embedUrl || `https://www.google.com/maps?q=${mapQuery}&output=embed`;
  const mapDirectionsUrl = storefront.maps.directionsUrl || `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;

  return (
    <div className={`storefront min-h-screen bg-background [--mobile-nav-height:calc(3.5rem+1px+env(safe-area-inset-bottom))] ${showFooter ? "" : "pb-[var(--mobile-nav-height)] md:pb-0"}`}>
      {/* Cartelle 3-zone clean top bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-2 px-3 md:h-20 md:gap-4 md:px-10">
          <StorefrontWordmark location={location} compact />

          <nav
            aria-label="Storefront navigation"
            className="hidden items-center gap-7 md:flex"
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

          <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none">
            <SearchModal />
            <LanguageSwitcher />
          </div>
        </div>
        {mobileCategories && (
          <MobileCategoryStrip categories={mobileCategories} selected={selectedCategory} />
        )}
      </header>

      <main className="mx-auto w-full max-w-[1280px] px-3 py-4 md:px-10 md:py-8">
        {children}
      </main>

      {showFooter && (
        <footer
          id="contact"
          className="mt-16 border-t border-border bg-card pb-[var(--mobile-nav-height)] text-sm text-muted-foreground md:pb-0"
        >
          <div className="mx-auto grid max-w-[1280px] gap-10 px-5 py-12 md:grid-cols-12 md:px-10">
            <div className="min-w-0 space-y-3 md:col-span-6">
              <StorefrontWordmark location={location} />
              <iframe
                title={`Google Maps · ${location}`}
                src={mapEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-52 w-full rounded-lg border border-border bg-muted"
              />
              <a
                href={mapDirectionsUrl}
                className="inline-block text-xs font-medium text-primary underline underline-offset-4"
              >
                {mapAddress}
              </a>
              {contactHref.startsWith("https:") && (
                <a href={contactHref} className="inline-flex min-h-11 items-center text-primary underline md:hidden">WhatsApp</a>
              )}
              {contactNumber ? (
                <p className="text-sm text-foreground">{contactNumber}</p>
              ) : null}
              {openingHours ? (
                <p className="text-xs text-muted-foreground">
                  Hours: {openingHours}
                </p>
              ) : null}
              <p className="pt-4 text-xs text-muted-foreground">
                {storefront.footer.description}
              </p>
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
          </div>
        </footer>
      )}

      <MobileShoppingNav browsingCategories={browsingCategories} />
    </div>
  );
}
