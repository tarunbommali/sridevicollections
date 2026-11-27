"use client";

import { getDictionary, useLocale } from "@/components/shared/language-switcher";

type Dictionary = ReturnType<typeof getDictionary>;
type SectionKey = keyof Dictionary;

export function LocalizedText<S extends SectionKey>({
  section,
  field,
}: {
  section: S;
  field: keyof Dictionary[S];
}) {
  const dict = getDictionary(useLocale());
  const value = dict[section][field];
  return <>{typeof value === "string" ? value : ""}</>;
}

export function LocalizedCategoryName({
  slug,
  fallback,
}: {
  slug: string;
  fallback: string;
}) {
  const { shopping } = getDictionary(useLocale());
  const translated = shopping.categoryNames[slug as keyof typeof shopping.categoryNames];
  return <>{translated ?? fallback}</>;
}
