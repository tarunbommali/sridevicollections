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
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 border border-border bg-white px-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary md:gap-1.5 md:px-3"
    >
      <Globe className="hidden size-3.5 text-primary md:block" />
      <span className={locale === "en" ? "font-bold text-primary" : "text-muted-foreground"}>
        EN
      </span>
      <span className="text-border">/</span>
      <span className={locale === "te" ? "font-bold text-primary" : "text-muted-foreground"}>
        తె
      </span>
    </button>
  );
}
