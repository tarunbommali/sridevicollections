"use client";

import Link from "next/link";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { storeInformation, type StoreInformationKey } from "./content";

const headingAnchorClass = "scroll-mt-24 max-[363px]:scroll-mt-28 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";

export function StoreInformationContent({
  page,
  phone,
  whatsapp,
}: {
  page: StoreInformationKey;
  phone?: string | null;
  whatsapp?: string | null;
}) {
  const locale = useLocale();
  const labels = getDictionary(locale).storeInformation;
  const copy = storeInformation[locale][page];
  const reviewSectionId = `${page}-details-to-confirm-before-publishing`;
  const phoneDigits = phone?.replace(/[^+\d]/g, "");
  const whatsappDigits = whatsapp?.replace(/\D/g, "");
  const sections = copy.sections.map(([id, title]) => ({ id, title }));
  if (copy.review) sections.push({ id: reviewSectionId, title: labels.review });

  return (
    <div lang={locale} className="py-4 sm:py-8 lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-12">
      <article className="max-w-2xl space-y-8">
        <div className="space-y-3">
          <h1 className="type-h1 text-pretty font-semibold text-foreground">{labels[page]}</h1>
          {copy.review && (
            <p className="inline-block rounded-md border border-border bg-accent px-3 py-1 text-sm font-medium text-primary">
              {labels.draft}
            </p>
          )}
          <p className="type-body-l text-muted-foreground">{copy.intro}</p>
        </div>
        {copy.sections.map(([id, title, body]) => (
          <section key={id} className="space-y-2">
            <h2 id={id} tabIndex={-1} className={`text-xl font-semibold text-foreground ${headingAnchorClass}`}>{title}</h2>
            <p className="leading-relaxed text-muted-foreground">{body}</p>
          </section>
        ))}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-border pt-5 text-sm">
          {page === "about" && (
            <Link href="/shop" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 font-medium text-primary-foreground transition-colors hover:bg-primary-hover">
              {labels.explore}
            </Link>
          )}
          <Link href="#contact" className="font-medium text-primary underline underline-offset-4">{labels.contact}</Link>
          {phoneDigits && <a href={`tel:${phoneDigits}`} className="font-medium text-primary underline underline-offset-4">{phone}</a>}
          {whatsappDigits && (
            <a href={`https://wa.me/${whatsappDigits}`} className="font-medium text-primary underline underline-offset-4">
              {locale === "te" ? "వాట్సాప్" : "WhatsApp"}
            </a>
          )}
        </div>
        {copy.review && (
          <aside className="space-y-3 rounded-lg border border-border bg-card p-5">
            <h2 id={reviewSectionId} tabIndex={-1} className={`font-semibold text-foreground ${headingAnchorClass}`}>{labels.review}</h2>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
              {copy.review.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </aside>
        )}
      </article>
      <nav aria-label={labels.onThisPage} className="hidden min-w-0 border-l border-border pl-5 lg:sticky lg:top-24 lg:block">
        <p className="text-sm font-semibold text-foreground">{labels.onThisPage}</p>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed">
          {sections.map(({ id, title }) => (
            <li key={id}>
              <a href={`#${id}`} className="inline-block rounded-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
