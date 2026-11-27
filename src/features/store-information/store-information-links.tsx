"use client";

import Link from "next/link";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { storeInformationLinks } from "./content";

export function StoreInformationLinks() {
  const locale = useLocale();
  const labels = getDictionary(locale).storeInformation;

  return (
    <nav aria-label={labels.group} lang={locale} className="min-w-0 space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">{labels.group}</h2>
      <ul className="space-y-2.5 text-sm">
        {storeInformationLinks.map(({ key, href }) => (
          <li key={key}><Link href={href} className="break-words hover:text-primary">{labels[key]}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
