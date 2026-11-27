export const CATEGORY_THUMBNAIL_PASTEL_PRESETS = [
  { label: "Soft Blush", hex: "#F8E8EE" },
  { label: "Warm Cream", hex: "#FAF3E8" },
  { label: "Mint Pastel", hex: "#E9F5EE" },
  { label: "Lavender Mist", hex: "#F1ECF9" },
  { label: "Sky Pastel", hex: "#EAF3FA" },
  { label: "Peach Pastel", hex: "#FCEEE6" },
] as const;

export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split("")
      .map((c) => `${c}${c}`)
      .join("");
    return `#${expanded.toUpperCase()}`;
  }
  return null;
}

export interface CategoryThumbnailPromptInput {
  categoryName: string;
  backgroundHex: string;
}

export function buildCategoryThumbnailPrompt(
  input: CategoryThumbnailPromptInput,
): string {
  const categoryLabel = input.categoryName.trim() || "Store category";
  const normalizedHex = normalizeHexColor(input.backgroundHex);

  const backgroundSpec = normalizedHex
    ? `${normalizedHex} (single solid plain pastel background)`
    : `Auto-select a suitable plain pastel background based on the "${categoryLabel}" category`;

  const backgroundRuleLines = normalizedHex
    ? [
        `- Replace the existing background with the single solid plain pastel background color ${normalizedHex} that complements the products.`,
        "- Use only this single solid background color.",
      ]
    : [
        "- Replace the existing background with a unique, plain pastel background that complements the products.",
        `- Automatically select a suitable plain pastel background color based on the "${categoryLabel}" category without asking unnecessary questions.`,
        "- Use a single solid background color.",
      ];

  return [
    "Act as a professional e-commerce product photographer for Sridevi Collections.",
    "",
    "Transform the attached reference image into a clean, attractive and professional category thumbnail suitable for mobile, tablet and desktop screens.",
    "",
    `Category: ${categoryLabel}`,
    `Background color: ${backgroundSpec}`,
    "",
    "Product requirements:",
    "- Preserve the exact products shown in the reference image.",
    "- Maintain their original shapes, colors, materials, textures and designs.",
    "- Do not add unrelated products or accessories.",
    "- Arrange the products naturally in the center.",
    "- Make the products large, clear and easily recognizable at small thumbnail sizes.",
    "",
    "Background requirements:",
    ...backgroundRuleLines,
    "- Maintain sufficient contrast between the products and background.",
    "- Do not use gradients, patterns, fabric backgrounds, decorative elements or unnecessary props.",
    "- Use subtle natural product shadows where appropriate.",
    "",
    "Image composition:",
    "- Resolution: 1024 × 1024 pixels.",
    "- Aspect ratio: 1:1 square.",
    "- Center the product composition horizontally and vertically.",
    "- Products should occupy approximately 75–85% of the canvas.",
    "- Maintain sufficient safe margins on all sides so nothing clips on mobile, tablet or desktop screens.",
    "- Preserve natural product proportions.",
    "- Do not crop, stretch or compress the products.",
    "- Avoid excessive empty space.",
    "",
    "Photography style:",
    "- Realistic professional e-commerce photography.",
    "- Natural and vibrant product colors.",
    "- Soft studio lighting.",
    "- Sharp and clear product details.",
    "- Minimal, modern and elegant appearance.",
    "- Consistent visual style suitable for an Indian retail store.",
    "",
    "Restrictions (do not include):",
    "- Category names or text.",
    "- Brand logos.",
    "- Watermarks.",
    "- Prices or discount labels.",
    "- Decorative borders.",
    "- Rounded corners.",
    "- Website navigation or UI elements.",
    "- Heavy shadows or gradients.",
    "",
    "Generate only one standalone square category thumbnail. The image should remain clear and attractive when displayed at small mobile thumbnail sizes or larger desktop sizes.",
  ].join("\n");
}
