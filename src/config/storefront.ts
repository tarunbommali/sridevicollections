export const storefront = {
  location: {
    shortAddress: "Govindapuram",
    cityLabel: "Govindapuram, Srikakulam",
    fullAddress: "Govindapuram, Srikakulam, Andhra Pradesh 532218",
  },
  maps: {
    // Set verified store map URLs here. Empty values fall back to an address search.
    embedUrl: "",
    directionsUrl: "",
  },
} as const;

export function resolveStoreMapInfo(location?: string | null) {
  const trimmed = location?.trim() || storefront.location.shortAddress;
  const normalized = trimmed.split(",").map((part) => part.trim().toLowerCase()).join(", ");
  const isDefaultLocation =
    normalized === storefront.location.shortAddress.toLowerCase() ||
    normalized === storefront.location.fullAddress.toLowerCase();
  const mapAddress = normalized === storefront.location.shortAddress.toLowerCase()
    ? storefront.location.fullAddress
    : trimmed;
  const shortLocation = isDefaultLocation
    ? storefront.location.cityLabel
    : trimmed.split(",").map((part) => part.trim()).filter(Boolean).slice(0, 2).join(", ") || mapAddress;
  const mapQuery = encodeURIComponent(mapAddress);

  return {
    isDefaultLocation,
    mapAddress,
    shortLocation,
    embedUrl: storefront.maps.embedUrl || `https://www.google.com/maps?q=${mapQuery}&output=embed`,
    directionsUrl: storefront.maps.directionsUrl || `https://www.google.com/maps/search/?api=1&query=${mapQuery}`,
  };
}
