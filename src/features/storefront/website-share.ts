import { getDictionary, type SupportedLocale } from "@/components/shared/language-switcher";
import { brand } from "@/lib/brand";
import type { Database } from "@/types/database.types";

export type WebsiteShareOffer = Database["public"]["Views"]["public_website_share_offer"]["Row"];
export type WebsiteShareSource = "website" | "confirmed";

const productionUrl = "https://sridevicollection.vercel.app/";

export function websiteShareUrl(configured = process.env.NEXT_PUBLIC_STOREFRONT_URL) {
  try {
    const url = new URL(configured ?? productionUrl);
    if (url.protocol === "https:" && !url.username && !url.password &&
      url.hostname.includes(".") && !url.hostname.endsWith(".localhost") &&
      !/^[\d.]+$/.test(url.hostname)) return `${url.origin}/`;
  } catch {
    // Use the storefront URL supplied for this feature.
  }
  return productionUrl;
}

export function buildWebsiteShare(
  locale: SupportedLocale,
  source: WebsiteShareSource,
  offer: WebsiteShareOffer | null,
  now = Date.now(),
) {
  const { websiteShare: copy } = getDictionary(locale);
  const paragraphs = [source === "confirmed" ? copy.confirmedMessage : copy.websiteMessage];
  if (offer && Date.parse(offer.ends_at) > now) {
    const format = (template: string, values: Record<string, number | string>) =>
      template.replace(/\{(\w+)\}/g, (token, key: string) => String(values[key] ?? token));
    const amount = new Intl.NumberFormat(locale === "te" ? "te-IN" : "en-IN").format(offer.value);
    const discount = format(copy.discount[offer.type], { amount });
    const terms = [format(copy.offer, { discount, code: offer.code })];
    if (offer.minimum_cart_value) terms.push(format(copy.minimum, { amount: offer.minimum_cart_value }));
    if (offer.maximum_discount) terms.push(format(copy.maximum, { amount: offer.maximum_discount }));
    if (!offer.applies_to_all) terms.push(copy.eligibleOnly);
    paragraphs.push(terms.join(" "));
    const message = locale === "te" ? offer.message_te : offer.message_en;
    if (message) paragraphs.push(message);
  }
  return { title: brand.name, text: paragraphs.join("\n\n"), url: websiteShareUrl() };
}
