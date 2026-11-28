import { brand } from "@/lib/brand";
import { Suspense } from "react";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";
import mainLogo from "../../../public/main-logo.png";
import mobileLogo from "../../../public/main-logo-mobile.png";
import { FooterStoreMap } from "./footer-store-map";
import { StorefrontDesktopNav } from "./storefront-desktop-nav";
import { MobileShoppingNav } from "@/features/storefront/components/mobile-shopping";
import { WebsiteShareButton } from "@/features/storefront/components/website-share-button";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { LocalizedText } from "@/components/shared/localized-text";
import { NavbarSearch } from "@/components/shared/navbar-search";
import { StoreInformationLinks } from "@/features/store-information/store-information-links";
import { resolveStoreMapInfo, storefront } from "@/config/storefront";
import { buildWhatsAppUrl } from "@/features/whatsapp/message";

interface StorefrontShellProps {
  location?: string;
  contactNumber?: string | null;
  openingHours?: string | null;
  whatsappNumber?: string | null;
  showFooter?: boolean;
  showSearch?: boolean;
  browsingCategories?: boolean;
  searchQuery?: string;
  topStrip?: React.ReactNode;
  children: React.ReactNode;
}

const { props: mobileLogoProps } = getImageProps({ src: mobileLogo, alt: "", sizes: "36px" });

export function StorefrontShell({
  location = storefront.location.shortAddress,
  contactNumber,
  openingHours,
  whatsappNumber,
  showFooter = true,
  showSearch = true,
  browsingCategories = false,
  searchQuery,
  topStrip,
  children,
}: StorefrontShellProps) {
  const {
    mapAddress,
    embedUrl: mapEmbedUrl,
    directionsUrl: mapDirectionsUrl,
  } = resolveStoreMapInfo(location);
  const contactHref = whatsappNumber && /\d/.test(whatsappNumber)
    ? buildWhatsAppUrl(whatsappNumber)
    : null;

  return (
    <div className={`storefront min-h-screen bg-background [--mobile-nav-height:calc(64px+env(safe-area-inset-bottom))] ${showFooter ? "" : "pb-[var(--mobile-nav-height)] md:pb-0"}`}>
      <header className="sticky top-0 z-20 border-b border-border bg-card backdrop-blur">
        <div className="storefront-container grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 max-[410px]:px-3 max-[363px]:h-auto max-[363px]:gap-y-0 max-[363px]:py-1 md:h-20 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-4">
          <Link href="/" aria-label={brand.name + ", " + location} className="col-start-1 row-start-1 inline-flex min-h-11 w-max max-w-full items-center gap-2 max-[363px]:col-span-2 md:gap-3">
            <picture className="shrink-0">
              <source media="(width < 48rem)" srcSet={mobileLogoProps.srcSet} sizes={mobileLogoProps.sizes} />
              <Image src={mainLogo} alt="" sizes="56px" className="h-11 w-9 object-contain md:size-14" />
            </picture>
            <Image src="/sridevi-wordmark.svg" alt="" width={180} height={55} className="h-auto w-[155px] shrink-0" unoptimized />
          </Link>

          <StorefrontDesktopNav />

          <div className="col-start-2 row-start-1 flex items-center gap-2 justify-self-end max-[410px]:gap-0 max-[363px]:col-span-2 max-[363px]:col-start-1 max-[363px]:row-start-2 md:col-start-3">
            {showSearch && <NavbarSearch key={searchQuery} initialQuery={searchQuery} />}
            <WebsiteShareButton />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {topStrip}

      <main className="storefront-container py-4 has-[nav[aria-label='Breadcrumb']]:pt-0 md:py-8 md:has-[nav[aria-label='Breadcrumb']]:pt-3">
        {children}
      </main>

      {showFooter && (
        <footer
          id="contact"
          className="mt-8 border-t border-border bg-secondary md:mt-16 pb-[var(--mobile-nav-height)] text-sm text-muted-foreground md:pb-0"
        >
          <div className="storefront-container grid gap-6 py-6 md:grid-cols-12 md:gap-x-10 md:py-8">
            <div className="min-w-0 md:col-span-6">
              <section aria-labelledby="footer-store-heading" className="space-y-3 rounded-xl border border-border bg-background p-4">
                <h2 id="footer-store-heading" className="text-[20px] font-semibold text-foreground md:text-xl">
                  <LocalizedText section="footer" field="visit" />
                </h2>
                <div className="flex items-start gap-2">
                  <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                  <address className="min-w-0 break-words not-italic">{mapAddress}</address>
                </div>
                <div className={contactHref ? "grid grid-cols-2 gap-2" : "grid"}>
                  <a href={mapDirectionsUrl} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-2 py-2 text-center font-medium text-primary-foreground transition-colors hover:bg-primary-hover">
                    <Navigation aria-hidden="true" className="size-4 shrink-0 fill-current" />
                    <LocalizedText section="footer" field="directions" />
                  </a>
                  {contactHref && (
                    <a href={contactHref} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-whatsapp/40 px-2 py-2 text-center font-medium text-success-text">
                      <Image src="/whatsapp.svg" alt="" width={20} height={20} className="size-5 shrink-0" />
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

      <Suspense fallback={null}>
        <MobileShoppingNav browsingCategories={browsingCategories} />
      </Suspense>
    </div>
  );
}
