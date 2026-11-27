import { brand } from "@/lib/brand";

export const storefront = {
  location: {
    shortAddress: "Govindapuram",
    fullAddress: "Govindapuram, Srikakulam, Andhra Pradesh 532218",
  },
  maps: {
    // Leave these empty to generate both URLs from the displayed address.
    embedUrl: "",
    directionsUrl: "",
  },
  footer: {
    description: `Browse products from ${brand.name} and order on WhatsApp.`,
  },
} as const;
