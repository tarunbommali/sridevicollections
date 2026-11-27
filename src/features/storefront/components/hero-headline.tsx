"use client";

import { getDictionary, useLocale } from "@/components/shared/language-switcher";

export function HeroHeadline() {
  const locale = useLocale();

  return (
    <h1 id="home-hero-title" lang={locale}
      className="storefront-wordmark mx-auto max-w-[26rem] text-balance text-[clamp(1.75rem,6.8vw,2.75rem)] font-semibold leading-[1.08] [font-variation-settings:'opsz'_12] md:mx-0 lg:text-[clamp(2.25rem,3.5vw,2.75rem)]">
      {getDictionary(locale).store.heroHeadline}
    </h1>
  );
}
