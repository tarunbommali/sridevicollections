"use client";

import { getDictionary, useLocale } from "@/components/shared/language-switcher";

export function HeroHeadline() {
  const locale = useLocale();

  return (
    <h1 id="home-hero-title" lang={locale}
      className="storefront-wordmark max-w-[26rem] text-balance text-[30px] font-semibold leading-[1.15] text-primary [font-variation-settings:'opsz'_12] max-md:wrap-anywhere md:text-[clamp(1.75rem,6.8vw,2.75rem)] md:leading-[1.08] lg:text-[clamp(2.25rem,3.5vw,2.75rem)]">
      {getDictionary(locale).store.heroHeadline}
    </h1>
  );
}
