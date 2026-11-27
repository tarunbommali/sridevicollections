export const PRODUCT_IMAGE_BACKGROUNDS = [
  { id: "white", label: "White", fullLabel: "Pure white (#FFFFFF)", hex: "#FFFFFF" },
  { id: "cream", label: "Warm cream", fullLabel: "Warm cream (#FCF7F1)", hex: "#FCF7F1" },
  { id: "light_grey", label: "Light grey", fullLabel: "Light grey (#EEEEEE)", hex: "#EEEEEE" },
] as const;

export type ProductImageBackgroundId = (typeof PRODUCT_IMAGE_BACKGROUNDS)[number]["id"];

export const PRODUCT_IMAGE_RESOLUTIONS = [
  { id: "1080", label: "1080 × 1080 · 1:1", pixels: 1080 },
  { id: "800", label: "800 × 800 · 1:1", pixels: 800 },
  { id: "1200", label: "1200 × 1200 · 1:1", pixels: 1200 },
  { id: "1600", label: "1600 × 1600 · 1:1", pixels: 1600 },
] as const;

const CATEGORY_GUIDELINE_RULES: Array<{
  match: RegExp;
  primaryFocus: string;
  galleryFocus: string;
  preservationRule: string;
}> = [
  {
    match: /jewel|necklace|earring|ring|bridal/i,
    primaryFocus: "Complete jewellery item centered cleanly",
    galleryFocus: "Clasp, stone detailing, and metal texture",
    preservationRule:
      "Preserve exact stone placement, metal finish, design, color, and the number of included pieces.",
  },
  {
    match: /hair|clip|band|claw|scrunchie/i,
    primaryFocus: "Full hair accessory centered cleanly",
    galleryFocus: "Side view, clip mechanism, and material finish",
    preservationRule:
      "Preserve exact shape, color, material, size, and clip or band mechanism.",
  },
  {
    match: /bangle|chooda|kangan/i,
    primaryFocus: "Complete bangle or set arranged neatly",
    galleryFocus: "Pattern, thickness, and inner/outer finish",
    preservationRule:
      "Preserve exact bangle count, pattern, stone work, thickness, and finish.",
  },
  {
    match: /bag|purse|clutch|handbag|pouch/i,
    primaryFocus: "Front view of the bag or purse",
    galleryFocus: "Side profile, interior compartment, and zipper details",
    preservationRule:
      "Preserve stitching, handles, zippers, texture, branding, and actual compartments.",
  },
  {
    match: /gift|hamper/i,
    primaryFocus: "Complete gift item or hamper",
    galleryFocus: "Packaging, ribbon/box details, and alternate angle",
    preservationRule:
      "Preserve all included items, packaging, and exact proportions without adding extra props.",
  },
  {
    match: /frame|photo/i,
    primaryFocus: "Front-facing photo frame",
    galleryFocus: "Frame border texture and back stand",
    preservationRule:
      "Preserve the original frame design, border, artwork, and dimensions.",
  },
  {
    match: /flower|bouquet|floral/i,
    primaryFocus: "Entire bouquet including stems",
    galleryFocus: "Petal details and side view",
    preservationRule:
      "Preserve the complete bouquet, flower colors, flower count, and stems.",
  },
  {
    match: /decor|home/i,
    primaryFocus: "Full decorative item centered cleanly",
    galleryFocus: "Surface texture, finish, and alternate angle",
    preservationRule:
      "Preserve exact decorative shape, surface finish, color, and proportions.",
  },
  {
    match: /beauty|cosmetic|makeup|skin|haircare/i,
    primaryFocus: "Original product packaging front view",
    galleryFocus: "Label, ingredients, and back packaging",
    preservationRule:
      "Preserve original packaging, product labels, brand name, quantity, and printed information.",
  },
];

const DEFAULT_CATEGORY_RULE = {
  primaryFocus: "Complete product centered cleanly",
  galleryFocus: "Material, packaging, and functional details",
  preservationRule:
    "Preserve exact product shape, color, material, size, design, packaging, and proportions.",
};

export function getCategoryImageGuideline(categoryName: string) {
  return (
    CATEGORY_GUIDELINE_RULES.find((rule) => rule.match.test(categoryName)) ??
    DEFAULT_CATEGORY_RULE
  );
}

export interface ProductImagePromptInput {
  productName: string;
  categoryName: string;
  backgroundId: ProductImageBackgroundId;
  resolutionId: string;
  outputCount: number;
  originalCount: number;
  preserveAppearance: boolean;
  additionalInstructions: string;
}

export function buildProductImagePrompt(input: ProductImagePromptInput): string {
  const bg =
    PRODUCT_IMAGE_BACKGROUNDS.find((b) => b.id === input.backgroundId) ??
    PRODUCT_IMAGE_BACKGROUNDS[0];
  const res =
    PRODUCT_IMAGE_RESOLUTIONS.find((r) => r.id === input.resolutionId) ??
    PRODUCT_IMAGE_RESOLUTIONS[0];
  const guideline = getCategoryImageGuideline(input.categoryName);

  const lines = [
    "Transform the attached original product photograph into a professional e-commerce catalogue image.",
    "",
    `Product: ${input.productName.trim() || "Store product"}`,
    `Category: ${input.categoryName || "Everyday essentials"}`,
    `Background: ${bg.fullLabel}`,
    `Output format: ${input.outputCount} separate square image(s) at ${res.label} (not a collage)`,
    "",
    "Master editing rules:",
    `- Remove the distracting original background and replace it with a clean ${bg.label.toLowerCase()} (${bg.hex}) background.`,
    "- Preserve the exact original product. Do not change its shape, color, material, size, design, packaging, labels, quantity, or proportions.",
    `- Category focus: Primary image — ${guideline.primaryFocus}. Additional angles — ${guideline.galleryFocus}.`,
    `- ${guideline.preservationRule}`,
    "- Improve lighting and clarity naturally without altering product colors.",
    "- Remove distracting background objects without removing genuine product parts.",
    "- Center the product with balanced whitespace (75–85% canvas coverage) and subtle natural shadows.",
    "- Do not add watermarks, brand logos, price labels, promotional text, decorative objects, or extra accessories.",
    "- Do not invent different product colors, sizes, or variants.",
  ];

  if (input.originalCount > 0 && input.outputCount > input.originalCount) {
    lines.push(
      `- Note: Only ${input.originalCount} original photo(s) supplied. If an alternate view cannot be accurately produced from the supplied photo(s), request another original photo instead of inventing hidden details.`,
    );
  }

  if (input.preserveAppearance) {
    lines.push("- Strict fidelity: Keep the product 100% faithful to the original store photograph.");
  }

  if (input.additionalInstructions.trim()) {
    lines.push(`Additional instructions: ${input.additionalInstructions.trim()}`);
  }

  return lines.join("\n");
}
