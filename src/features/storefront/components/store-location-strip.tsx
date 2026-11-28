"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronRight, MapPin, MessageCircle, Navigation, X } from "lucide-react";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { Button } from "@/components/ui/button";
import { resolveStoreMapInfo } from "@/config/storefront";
import { buildWhatsAppUrl } from "@/features/whatsapp/message";

interface StoreLocationStripProps {
  storeName?: string | null;
  address?: string | null;
  pickupEnabled?: boolean;
  whatsappNumber?: string | null;
  openingHours?: string | null;
}

export function StoreLocationStrip({
  storeName,
  address,
  pickupEnabled = true,
  whatsappNumber,
  openingHours,
}: StoreLocationStripProps) {
  const locale = useLocale();
  const dict = getDictionary(locale);
  const copy = dict.locationStrip;
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const previousOverflow = useRef<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const { isDefaultLocation, mapAddress, shortLocation, directionsUrl } = resolveStoreMapInfo(address);
  const displayShortAddress = locale === "te" && isDefaultLocation ? copy.shortAddress : shortLocation;
  const displayFullAddress = locale === "te" && isDefaultLocation ? dict.store.location : mapAddress;
  const displayStoreName = locale === "te" ? dict.store.name : (storeName || dict.store.name);
  const whatsappHref = whatsappNumber && /\d/.test(whatsappNumber)
    ? buildWhatsAppUrl(whatsappNumber)
    : null;

  function restoreScroll() {
    if (previousOverflow.current === null) return;
    document.body.style.overflow = previousOverflow.current;
    previousOverflow.current = null;
  }

  useEffect(() => restoreScroll, []);

  function open() {
    const element = dialog.current;
    if (!element || element.open) return;
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setIsOpen(true);
    element.showModal();
  }

  function close() {
    dialog.current?.close();
  }

  return (
    <section aria-label={copy.openDetails} className="bg-secondary">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={open}
        className="storefront-container flex min-h-11 w-full items-center justify-between gap-3 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <MapPin aria-hidden="true" className="size-[18px] shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium leading-tight text-foreground md:text-sm">
              {displayShortAddress}
            </span>
            {pickupEnabled && (
              <span className="block truncate text-[11px] leading-tight text-muted-foreground md:text-xs">
                {copy.freePickup}
              </span>
            )}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-primary" />
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => {
          setIsOpen(false);
          restoreScroll();
          if (trigger.current?.offsetWidth) trigger.current.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const box = event.currentTarget.getBoundingClientRect();
          if (
            event.clientY < box.top ||
            event.clientY > box.bottom ||
            event.clientX < box.left ||
            event.clientX > box.right
          ) {
            close();
          }
        }}
        className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-[20px] border-t border-border bg-card p-0 text-foreground backdrop:bg-overlay/40 md:inset-0 md:m-auto md:max-h-[calc(100dvh-2rem)] md:w-[calc(100%-2rem)] md:max-w-md md:rounded-xl md:border"
      >
        <div className="px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-5">
          <div aria-hidden="true" className="mb-1 flex justify-center md:hidden">
            <span className="h-1 w-8 rounded-full bg-border" />
          </div>
          <header className="flex items-center justify-between gap-2 pb-3">
            <h2 id={titleId} className="text-lg font-semibold text-foreground">
              {displayStoreName}
            </h2>
            <Button type="button" variant="ghost" size="icon" aria-label={copy.close} onClick={close}>
              <X aria-hidden="true" />
            </Button>
          </header>

          <div className="space-y-2.5 text-sm">
            <div className="flex items-start gap-2">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              <address className="min-w-0 break-words not-italic text-foreground">
                {displayFullAddress}
              </address>
            </div>
            <p className="text-muted-foreground">
              {pickupEnabled ? copy.pickupAvailable : copy.pickupUnavailable}
            </p>
            {openingHours && (
              <p className="text-xs text-muted-foreground">
                {copy.hours}: {openingHours}
              </p>
            )}
          </div>

          <div className={`mt-5 grid gap-2 ${whatsappHref ? "sm:grid-cols-2" : ""}`}>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Navigation aria-hidden="true" className="size-4 shrink-0" />
              {copy.directions}
            </a>
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-center text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <MessageCircle aria-hidden="true" className="size-4 shrink-0 text-primary" />
                {copy.whatsapp}
              </a>
            )}
          </div>
        </div>
      </dialog>
    </section>
  );
}
