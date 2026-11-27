"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Globe } from "lucide-react";
import en from "@/i18n/dictionaries/en.json";
import te from "@/i18n/dictionaries/te.json";

export type SupportedLocale = "en" | "te";

export function getDictionary(locale: SupportedLocale) {
  return locale === "te" ? te : en;
}

const STORAGE_KEY = "slc-lang";
const LOCALE_CHANGE = "slc-lang-change";

function subscribe(onChange: () => void) {
  window.addEventListener(LOCALE_CHANGE, onChange);
  return () => window.removeEventListener(LOCALE_CHANGE, onChange);
}

function applyLocale(locale: SupportedLocale) {
  document.documentElement.lang = locale;
  window.dispatchEvent(new Event(LOCALE_CHANGE));
}

export function useLocale() {
  return useSyncExternalStore<SupportedLocale>(
    subscribe,
    () => document.documentElement.lang === "te" ? "te" : "en",
    () => "en",
  );
}

export function LanguageSwitcher() {
  const locale = useLocale();

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "te") applyLocale("te");
    } catch {
      // Ignore storage errors
    }
  }, []);

  function toggleLocale() {
    const next: SupportedLocale = locale === "en" ? "te" : "en";
    applyLocale(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <button
      type="button"
      onClick={toggleLocale}
      aria-label={
        locale === "en"
          ? "Switch language to Telugu"
          : "Switch language to English"
      }
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-md px-1.5 text-[13px] font-medium text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-primary md:rounded-none md:border md:border-border md:bg-card md:px-3 md:text-xs md:hover:border-primary"
    >
      <Globe aria-hidden="true" className="size-5 text-primary md:size-3.5" />
      <span className={locale === "en" ? "font-bold text-primary max-[409px]:hidden" : "hidden text-muted-foreground md:inline"}>
        EN
      </span>
      <span className="hidden text-border md:inline">/</span>
      <span className={locale === "te" ? "font-bold text-primary max-[409px]:hidden" : "hidden text-muted-foreground md:inline"}>
        తె
      </span>
    </button>
  );
}
