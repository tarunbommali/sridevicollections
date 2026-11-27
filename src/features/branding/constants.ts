export interface PlatformResolution {
  id: string;
  label: string;
  dimensions: string;
  width: number;
  height: number;
  aspectRatio?: string;
  summaryName: string;
}

export const PLATFORM_RESOLUTIONS: readonly PlatformResolution[] = [
  {
    id: "whatsapp_status",
    label: "WhatsApp Status",
    dimensions: "1080 × 1920",
    width: 1080,
    height: 1920,
    aspectRatio: "9:16",
    summaryName: "WhatsApp Status",
  },
  {
    id: "instagram_story",
    label: "Instagram Story",
    dimensions: "1080 × 1920",
    width: 1080,
    height: 1920,
    aspectRatio: "9:16",
    summaryName: "Instagram Story",
  },
  {
    id: "instagram_post",
    label: "Instagram Portrait Post",
    dimensions: "1080 × 1350",
    width: 1080,
    height: 1350,
    aspectRatio: "4:5",
    summaryName: "Instagram Post",
  },
  {
    id: "whatsapp_sharing",
    label: "WhatsApp Product Sharing",
    dimensions: "1080 × 1080",
    width: 1080,
    height: 1080,
    aspectRatio: "1:1",
    summaryName: "Product Sharing",
  },
  {
    id: "instagram_square",
    label: "Instagram Square Post",
    dimensions: "1080 × 1080",
    width: 1080,
    height: 1080,
    aspectRatio: "1:1",
    summaryName: "Instagram Square",
  },
  {
    id: "facebook_post",
    label: "Facebook Post",
    dimensions: "1200 × 630",
    width: 1200,
    height: 630,
    aspectRatio: "1.91:1",
    summaryName: "Facebook Post",
  },
  {
    id: "mobile_banner",
    label: "Website Mobile Banner",
    dimensions: "1280 × 720",
    width: 1280,
    height: 720,
    aspectRatio: "16:9",
    summaryName: "Mobile Banner",
  },
  {
    id: "desktop_banner",
    label: "Website Desktop Banner",
    dimensions: "1920 × 720",
    width: 1920,
    height: 720,
    aspectRatio: "8:3",
    summaryName: "Desktop Banner",
  },
  {
    id: "a4_poster",
    label: "A4 Printed Poster",
    dimensions: "2480 × 3508",
    width: 2480,
    height: 3508,
    aspectRatio: "300 DPI",
    summaryName: "A4 Poster",
  },
  {
    id: "reel_cover",
    label: "Instagram Reel Cover",
    dimensions: "1080 × 1920",
    width: 1080,
    height: 1920,
    aspectRatio: "9:16",
    summaryName: "Reel Cover",
  },
] as const;

export const CAMPAIGN_TYPES = [
  "Product promotion",
  "Festival sale",
  "Special offer",
  "New arrivals",
  "Wedding gifts",
  "Clearance sale",
  "Store announcement",
  "General brand promotion",
] as const;

export type CampaignType = (typeof CAMPAIGN_TYPES)[number];

export const CAMPAIGN_FIELD_META: Record<
  CampaignType,
  {
    fieldLabel: string;
    placeholder: string;
    promptKey: string;
    badgeEn: string;
    badgeTe: string;
    defaultHeadlineEn: string;
    defaultHeadlineTe: string;
  }
> = {
  "Product promotion": {
    fieldLabel: "Product name (optional)",
    placeholder: "e.g. Artificial Flower Bouquet",
    promptKey: "Featured product",
    badgeEn: "FEATURED PRODUCT",
    badgeTe: "ప్రత్యేక ఉత్పత్తి",
    defaultHeadlineEn: "Featured Collection",
    defaultHeadlineTe: "ప్రత్యేక కలెక్షన్",
  },
  "Festival sale": {
    fieldLabel: "Festival / Campaign title (optional)",
    placeholder: "e.g. Sankranti Festive Sale",
    promptKey: "Festival / Campaign title",
    badgeEn: "FESTIVAL SALE",
    badgeTe: "పండుగ సేల్",
    defaultHeadlineEn: "Festive Celebration Sale",
    defaultHeadlineTe: "పండుగ ప్రత్యేక ఆఫర్లు",
  },
  "Special offer": {
    fieldLabel: "Offer title (optional)",
    placeholder: "e.g. Year-End Special",
    promptKey: "Offer title",
    badgeEn: "SPECIAL OFFER",
    badgeTe: "ప్రత్యేక ఆఫర్",
    defaultHeadlineEn: "Special Store Offer",
    defaultHeadlineTe: "ప్రత్యేక తగ్గింపు ఆఫర్",
  },
  "New arrivals": {
    fieldLabel: "Collection title (optional)",
    placeholder: "e.g. Bridal Bangles New Arrivals",
    promptKey: "New arrival collection",
    badgeEn: "NEW ARRIVALS",
    badgeTe: "కొత్త కలెక్షన్",
    defaultHeadlineEn: "Fresh New Arrivals",
    defaultHeadlineTe: "కొత్తగా వచ్చినవి",
  },
  "Wedding gifts": {
    fieldLabel: "Gift collection title (optional)",
    placeholder: "e.g. Return Gift Hampers",
    promptKey: "Wedding gift title",
    badgeEn: "WEDDING & GIFTS",
    badgeTe: "వివాహ బహుమతులు",
    defaultHeadlineEn: "Elegant Wedding Gifts",
    defaultHeadlineTe: "శుభకార్య బహుమతులు",
  },
  "Clearance sale": {
    fieldLabel: "Clearance title (optional)",
    placeholder: "e.g. Season-End Bangles Clearance",
    promptKey: "Clearance sale title",
    badgeEn: "CLEARANCE SALE",
    badgeTe: "క్లియరెన్స్ సేల్",
    defaultHeadlineEn: "Season Clearance Sale",
    defaultHeadlineTe: "క్లియరెన్స్ సేల్",
  },
  "Store announcement": {
    fieldLabel: "Announcement title (optional)",
    placeholder: "e.g. Now Open on Sundays",
    promptKey: "Announcement headline",
    badgeEn: "STORE ANNOUNCEMENT",
    badgeTe: "స్టోర్ ప్రకటన",
    defaultHeadlineEn: "Store Update",
    defaultHeadlineTe: "స్టోర్ ముఖ్య గమనిక",
  },
  "General brand promotion": {
    fieldLabel: "Brand headline (optional)",
    placeholder: "e.g. All products",
    promptKey: "Brand headline",
    badgeEn: "SRIDEVI COLLECTIONS",
    badgeTe: "శ్రీదేవి కలెక్షన్స్",
    defaultHeadlineEn: "Your Everyday Elegance",
    defaultHeadlineTe: "మీ అందమైన అలంకరణకు",
  },
};

export const OFFER_TYPES = [
  "Percentage discount",
  "Flat discount",
  "Special price",
  "Buy one, get one",
  "Combo offer",
  "No offer",
] as const;

export type OfferType = (typeof OFFER_TYPES)[number];

export const LANGUAGE_OPTIONS = ["English", "Telugu", "Both"] as const;

export const CTA_OPTIONS = [
  "Order on WhatsApp",
  "Shop Now",
  "Visit Our Store",
  "Explore Collection",
  "Grab the Offer",
  "No call-to-action",
] as const;

export const CTA_TRANSLATIONS: Record<string, string> = {
  "Order on WhatsApp": "వాట్సాప్‌లో ఆర్డర్ చేయండి",
  "Shop Now": "ఇప్పుడే షాప్ చేయండి",
  "Visit Our Store": "మా స్టోర్‌ను సందర్శించండి",
  "Explore Collection": "కలెక్షన్ చూడండి",
  "Grab the Offer": "ఆఫర్ పొందండి",
  "No call-to-action": "",
};

export const BRAND_COLORS = [
  { name: "Primary maroon", hex: "#98134A" },
  { name: "Deep maroon", hex: "#800020" },
  { name: "Warm cream", hex: "#FCF7F1" },
  { name: "Muted gold", hex: "#C9A45C" },
  { name: "White", hex: "#FFFFFF" },
  { name: "Dark text", hex: "#211A1D" },
] as const;

export const DEFAULT_STOREFRONT_URL = "https://sridevicollection.vercel.app/";

export interface BrandingStoreInfo {
  storeName: string;
  websiteUrl: string;
  address: string;
  whatsappNumber: string | null;
  contactNumber: string | null;
  openingHours: string | null;
}

export interface CampaignFormState {
  platformId: string;
  campaignType: CampaignType;
  title: string;
  offerType: OfferType;
  discountPercent: string;
  flatDiscountAmount: string;
  specialOfferPrice: string;
  specialOriginalPrice: string;
  offerNote: string;
  couponCode: string;
  language: (typeof LANGUAGE_OPTIONS)[number];
  cta: string;
  additionalRequirements: string;
  includeLogo: boolean;
  includeQrCode: boolean;
  includeStoreDetails: boolean;
}

export interface ResolvedOfferCopy {
  primaryText: string;
  strikethroughText: string | null;
  subtext: string | null;
  promptSummary: string | null;
}

export function resolveOfferCopy(input: CampaignFormState): ResolvedOfferCopy {
  const note = input.offerNote.trim();
  const isTe = input.language === "Telugu";

  switch (input.offerType) {
    case "Percentage discount": {
      const pct = input.discountPercent.trim();
      if (!pct) {
        return {
          primaryText: "",
          strikethroughText: null,
          subtext: note || null,
          promptSummary: note ? `Percentage discount (${note})` : null,
        };
      }
      return {
        primaryText: isTe ? `${pct}% తగ్గింపు` : `${pct}% OFF`,
        strikethroughText: null,
        subtext: note || null,
        promptSummary: `${pct}% off${note ? ` (${note})` : ""}`,
      };
    }
    case "Flat discount": {
      const amt = input.flatDiscountAmount.trim();
      if (!amt) {
        return {
          primaryText: "",
          strikethroughText: null,
          subtext: note || null,
          promptSummary: note ? `Flat discount (${note})` : null,
        };
      }
      return {
        primaryText: isTe ? `₹${amt} తగ్గింపు` : `FLAT ₹${amt} OFF`,
        strikethroughText: null,
        subtext: note || null,
        promptSummary: `Flat ₹${amt} off${note ? ` (${note})` : ""}`,
      };
    }
    case "Special price": {
      const offerPrice = input.specialOfferPrice.trim();
      const originalPrice = input.specialOriginalPrice.trim();
      if (!offerPrice) {
        return {
          primaryText: "",
          strikethroughText: null,
          subtext: note || null,
          promptSummary: note ? `Special price (${note})` : null,
        };
      }
      return {
        primaryText: `₹${offerPrice}`,
        strikethroughText: originalPrice ? `₹${originalPrice}` : null,
        subtext: note || null,
        promptSummary: originalPrice
          ? `Special price ₹${offerPrice} (original ₹${originalPrice})${note ? ` · ${note}` : ""}`
          : `Special price ₹${offerPrice}${note ? ` · ${note}` : ""}`,
      };
    }
    case "Buy one, get one":
      return {
        primaryText: isTe ? "ఒకటి కొంటే ఒకటి ఉచితం" : "BUY 1 GET 1 FREE",
        strikethroughText: null,
        subtext: note || null,
        promptSummary: `Buy one, get one${note ? ` (${note})` : ""}`,
      };
    case "Combo offer":
      return {
        primaryText: isTe ? "కాంబో ఆఫర్" : "COMBO OFFER",
        strikethroughText: null,
        subtext: note || null,
        promptSummary: `Combo offer${note ? ` (${note})` : ""}`,
      };
    case "No offer":
    default:
      return {
        primaryText: "",
        strikethroughText: null,
        subtext: null,
        promptSummary: null,
      };
  }
}

export function buildCampaignPrompt(
  input: CampaignFormState,
  storeInfo?: BrandingStoreInfo,
): string {
  const platform =
    PLATFORM_RESOLUTIONS.find((p) => p.id === input.platformId) ??
    PLATFORM_RESOLUTIONS[0];
  const campaignMeta =
    CAMPAIGN_FIELD_META[input.campaignType] ??
    CAMPAIGN_FIELD_META["Product promotion"];
  const offerCopy = resolveOfferCopy(input);

  const languageText =
    input.language === "Both" ? "English and Telugu (bilingual)" : input.language;
  const ctaTelugu = CTA_TRANSLATIONS[input.cta] ?? "";
  const ctaLine =
    input.cta === "No call-to-action"
      ? "No call-to-action"
      : input.language === "Telugu" && ctaTelugu
        ? `${ctaTelugu} (${input.cta})`
        : input.language === "Both" && ctaTelugu
          ? `${input.cta} / ${ctaTelugu}`
          : input.cta;

  const lines = [
    "Create a minimal, elegant e-commerce marketing design for Sridevi Collections using the brand colors (#98134A primary maroon, #800020 deep maroon, #FCF7F1 warm cream, #C9A45C muted gold, #FFFFFF white, #211A1D dark text).",
    "",
    `Platform & resolution: ${platform.label} — ${platform.dimensions} px${platform.aspectRatio ? ` (${platform.aspectRatio})` : ""}`,
    `Campaign type: ${input.campaignType}`,
    `${campaignMeta.promptKey}: ${input.title.trim() || campaignMeta.defaultHeadlineEn}`,
  ];

  if (input.offerType === "No offer") {
    lines.push("Offer: No discount (clean brand/announcement layout, do not add discount badges)");
  } else if (offerCopy.promptSummary) {
    lines.push(`Offer: ${offerCopy.promptSummary}`);
  } else {
    lines.push(`Offer type: ${input.offerType}`);
  }

  const normalizedCoupon = input.couponCode.replace(/\s+/g, "").toUpperCase();
  if (normalizedCoupon && input.offerType !== "No offer") {
    lines.push(`Coupon code: ${normalizedCoupon}`);
  }

  lines.push(`Language: ${languageText}`);
  if (input.language === "Telugu") {
    lines.push(
      `Text language rule: Render all headlines, offer badges ("${campaignMeta.badgeTe}"), and CTA in natural Telugu script.`,
    );
  } else if (input.language === "Both") {
    lines.push(
      `Text language rule: Render clean bilingual English + Telugu copy ("${campaignMeta.badgeEn} / ${campaignMeta.badgeTe}").`,
    );
  }
  lines.push(`Call-to-action: ${ctaLine}`);

  if (input.includeLogo) {
    lines.push("Logo: Place the attached official transparent PNG logo cleanly without a white box.");
  }

  if (
    platform.id === "whatsapp_status" ||
    platform.id === "instagram_story" ||
    platform.id === "reel_cover"
  ) {
    lines.push(
      "Safe area rule: Reserve ~250px at top and bottom edges; keep logo in upper safe area and focal content centered.",
    );
  }

  const contactParts: string[] = [];
  if (input.includeStoreDetails) {
    if (storeInfo?.websiteUrl) contactParts.push(`Website: ${storeInfo.websiteUrl}`);
    if (storeInfo?.whatsappNumber) contactParts.push(`WhatsApp: ${storeInfo.whatsappNumber}`);
    if (storeInfo?.address) contactParts.push(`Address: ${storeInfo.address}`);
  }
  if (input.includeQrCode) {
    contactParts.push(
      `Leave a clean white square area or place the attached scannable QR code (${storeInfo?.websiteUrl ?? DEFAULT_STOREFRONT_URL}) without redrawing it`,
    );
  }
  if (contactParts.length > 0) {
    lines.push(`Store details: ${contactParts.join(" | ")}`);
  }

  if (input.additionalRequirements.trim()) {
    lines.push(`Additional instructions: ${input.additionalRequirements.trim()}`);
  }

  lines.push(
    "",
    "Do not invent prices, discounts, countdown timers, or extra product accessories. Keep the composition uncluttered.",
  );

  return lines.join("\n");
}

export const MASTER_MARKETING_PROMPT = `# Sridevi Collections — AI Marketing Designer

Act as a professional e-commerce graphic designer for Sridevi Collections, a local retail store offering jewellery, hair accessories, bags, beauty products, gifts, decorative items and everyday essentials.

## Brand Identity
- Personality: Elegant, feminine, friendly, affordable, trustworthy, modern Indian retail
- Primary maroon: #98134A | Deep maroon: #800020 | Warm cream: #FCF7F1 | Muted gold: #C9A45C | White: #FFFFFF | Dark text: #211A1D

## Logo & Product Rules
- Use the official Sridevi Collections transparent PNG logo without a white rectangular box.
- Preserve exact product shape, color, texture, and proportions.
- Never invent prices, fake discounts, or fake countdown timers.

## Offer Hierarchy
1. Headline / product title
2. Focal product image (or clean typography when no product photo)
3. Offer price or discount
4. Coupon code (if applicable)
5. Single primary call-to-action
6. Logo and supporting store info

## WhatsApp Status (1080 × 1920, 9:16)
- Reserve ~250px at top and bottom as safe areas.
- Keep logo in the upper safe area and important text/CTA inside the usable center.`;
