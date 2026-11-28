"use client";

import { useEffect, useSyncExternalStore } from "react";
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
      lang={locale === "en" ? "te" : "en"}
      aria-label={
        locale === "en"
          ? "Switch language to Telugu"
          : "Switch language to English"
      }
      className="inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-border bg-card px-2.5 py-1.5 text-xs leading-none font-semibold text-primary transition-colors hover:border-primary hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-primary max-[410px]:px-2 md:px-3"
    >
      {locale === "en" ? "తెలుగు" : "English"}
    </button>
  );
}
