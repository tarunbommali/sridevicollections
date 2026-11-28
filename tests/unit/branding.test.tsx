import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  BRAND_COLORS,
  buildCampaignPrompt,
  resolveOfferCopy,
  type CampaignFormState,
} from "@/features/branding/constants";
import { buildProductImagePrompt } from "@/features/branding/product-image-constants";
import {
  buildCategoryThumbnailPrompt,
  normalizeHexColor,
} from "@/features/branding/category-thumbnail-constants";
import { generateQrMatrix, qrMatrixToSvg } from "@/features/branding/qr";
import { BrandingStudio } from "@/features/branding/components/branding-studio";

const BASE_FORM: CampaignFormState = {
  platformId: "whatsapp_status",
  campaignType: "Festival sale",
  title: "Sankranti Festive Sale",
  offerType: "Percentage discount",
  discountPercent: "20",
  flatDiscountAmount: "",
  specialOfferPrice: "",
  specialOriginalPrice: "",
  offerNote: "on all bangles",
  couponCode: "festive 10",
  language: "Both",
  cta: "Order on WhatsApp",
  additionalRequirements: "Valid till Sunday",
  includeLogo: true,
  includeQrCode: true,
  includeStoreDetails: true,
};

describe("Branding & Marketing workspace", () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it("resolves conditional offer copy without contradictory discount text", () => {
    expect(resolveOfferCopy(BASE_FORM).primaryText).toBe("20% OFF");
    expect(
      resolveOfferCopy({
        ...BASE_FORM,
        offerType: "Flat discount",
        flatDiscountAmount: "150",
      }).primaryText,
    ).toBe("FLAT ₹150 OFF");
    expect(
      resolveOfferCopy({
        ...BASE_FORM,
        offerType: "Special price",
        specialOfferPrice: "99",
        specialOriginalPrice: "199",
      }),
    ).toMatchObject({ primaryText: "₹99", strikethroughText: "₹199" });

    const noOfferPrompt = buildCampaignPrompt({
      ...BASE_FORM,
      offerType: "No offer",
    });
    expect(noOfferPrompt).toContain("No discount");
    expect(noOfferPrompt).not.toContain("20% off");
    expect(noOfferPrompt).not.toContain("FESTIVE10");
  });

  it("builds a localized campaign prompt with store settings and normalized coupon", () => {
    const prompt = buildCampaignPrompt(BASE_FORM, {
      storeName: "Sridevi Collections",
      websiteUrl: "https://sridevicollection.vercel.app/",
      address: "Govindapuram, Srikakulam",
      whatsappNumber: "+91 8096705653",
      contactNumber: null,
      openingHours: null,
    });

    expect(prompt).toContain("WhatsApp Status — 1080 × 1920 px (9:16)");
    expect(prompt).toContain("Festival / Campaign title: Sankranti Festive Sale");
    expect(prompt).toContain("20% off (on all bangles)");
    expect(prompt).toContain("Coupon code: FESTIVE10");
    expect(prompt).toContain("English and Telugu");
    expect(prompt).toContain("WhatsApp: +91 8096705653");
    expect(prompt).toContain("250px");
  });

  it("renders 3 tabs, conditional offer fields, Telugu preview, and deduplicated assets", () => {
    render(<BrandingStudio />);

    // Default tab is Campaigns
    expect(screen.getByRole("tab", { name: "Campaigns" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Create campaign")).toBeTruthy();
    expect(screen.getByText("1080 × 1920 pixels · 9:16")).toBeTruthy();

    // Conditional offer inputs
    expect(screen.getByLabelText("Discount (%)")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Offer type"), {
      target: { value: "Flat discount" },
    });
    expect(screen.getByLabelText("Discount amount (₹)")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Offer type"), {
      target: { value: "No offer" },
    });
    expect(screen.queryByLabelText("Discount amount (₹)")).toBeNull();
    expect(screen.queryByPlaceholderText("e.g. YEARENDSALE")).toBeNull();

    // Switch back to Percentage discount and test coupon normalization + Telugu preview
    fireEvent.change(screen.getByLabelText("Offer type"), {
      target: { value: "Percentage discount" },
    });
    const couponInput = screen.getByPlaceholderText("e.g. YEARENDSALE") as HTMLInputElement;
    fireEvent.change(couponInput, { target: { value: " year end 20 " } });
    expect(couponInput.value).toBe("YEAREND20");

    fireEvent.change(screen.getByLabelText("Campaign type"), {
      target: { value: "Festival sale" },
    });
    expect(screen.getByText("Festival / Campaign title (optional)")).toBeTruthy();

    fireEvent.click(screen.getByText("Telugu"));
    expect(screen.getByText("పండుగ సేల్")).toBeTruthy();
    expect(screen.getByText("వాట్సాప్‌లో ఆర్డర్ చేయండి")).toBeTruthy();

    // Brand Assets tab
    fireEvent.click(screen.getByRole("tab", { name: "Brand Assets" }));
    expect(screen.getByText("Official Transparent Logo")).toBeTruthy();
    expect(screen.getByText("Standalone Brand Icon")).toBeTruthy();
    expect(screen.getByText("Website QR Code")).toBeTruthy();
    expect(screen.getByText("WhatsApp QR Code")).toBeTruthy();
    expect(screen.getByText("Store contact details")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Primary maroon/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(BRAND_COLORS[0].hex);

    // Guidelines tab
    fireEvent.click(screen.getByRole("tab", { name: "Guidelines" }));
    expect(screen.getByText("Master AI Marketing Prompt")).toBeTruthy();
    expect(screen.getByText("Platform resolutions")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View prompt" }));
    expect(screen.getByText(/# Sridevi Collections — AI Marketing Designer/)).toBeTruthy();
  });

  it("generates a scannable QR SVG for the storefront URL", () => {
    const matrix = generateQrMatrix("https://sridevicollection.vercel.app/");
    expect(matrix.length).toBe(29);
    const svg = qrMatrixToSvg(matrix);
    expect(svg).toContain("<svg");
    expect(svg).toContain('fill="#211A1D"');

    const highEccMatrix = generateQrMatrix("https://sridevicollection.vercel.app/", { ecc: "H" });
    expect(highEccMatrix.length).toBeGreaterThanOrEqual(37);
    const brandedSvg = qrMatrixToSvg(highEccMatrix, {
      quietZone: 4,
      fill: "#98134A",
      rounded: true,
    });
    expect(brandedSvg).toContain('fill="#98134A"');
    expect(brandedSvg).toContain('rx="0.28"');
  });

  it("renders branded Website and WhatsApp QR codes in Brand Assets when whatsappNumber is configured", () => {
    render(
      <BrandingStudio
        storeInfo={{
          storeName: "Sridevi Collections",
          websiteUrl: "https://sridevicollection.vercel.app/",
          address: "Govindapuram, Srikakulam",
          whatsappNumber: "+91 80967 05653",
          contactNumber: null,
          openingHours: null,
        }}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Brand Assets" }));
    expect(screen.getByText("Website QR Code")).toBeTruthy();
    expect(screen.getByText("Scan to shop")).toBeTruthy();
    expect(screen.getByAltText("Website QR Code for https://sridevicollection.vercel.app/")).toBeTruthy();

    expect(screen.getByText("WhatsApp QR Code")).toBeTruthy();
    expect(screen.getByText("Scan to chat")).toBeTruthy();
    expect(screen.getByText("https://wa.me/918096705653")).toBeTruthy();
    expect(screen.getByAltText("WhatsApp QR Code for https://wa.me/918096705653")).toBeTruthy();
  });

  it("generates category-aware product image prompts and renders the Product Images tab", () => {
    const prompt = buildProductImagePrompt({
      productName: "Bridal Pearl Necklace",
      categoryName: "Jewellery",
      backgroundId: "white",
      resolutionId: "1080",
      outputCount: 2,
      originalCount: 1,
      preserveAppearance: true,
      additionalInstructions: "Highlight clasp",
    });

    expect(prompt).toContain("Bridal Pearl Necklace");
    expect(prompt).toContain("Pure white (#FFFFFF)");
    expect(prompt).toContain("1080 × 1080 · 1:1");
    expect(prompt).toContain("Preserve exact stone placement");
    expect(prompt).toContain("Only 1 original photo(s) supplied");
    expect(prompt).toContain("Highlight clasp");

    render(
      <BrandingStudio
        categories={[
          { id: "cat-1", name: "Jewellery" },
          { id: "cat-2", name: "Home Decor" },
        ]}
        products={[
          { id: "prod-1", name: "Pearl Necklace", sku: "SLC-001", category_id: "cat-1" },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Product Images" }));
    expect(screen.getByText("Product Image Studio")).toBeTruthy();
    expect(screen.getByText("0/4")).toBeTruthy();
    expect(screen.getByText("Add photo — Browse or drop")).toBeTruthy();
    expect(screen.getByLabelText("Product category")).toBeTruthy();
  });

  it("generates category thumbnail prompts with hex color or auto pastel and renders Category Thumbnails tab", () => {
    expect(normalizeHexColor("#abc")).toBe("#AABBCC");
    expect(normalizeHexColor("f8e8ee")).toBe("#F8E8EE");
    expect(normalizeHexColor("invalid")).toBeNull();

    const customHexPrompt = buildCategoryThumbnailPrompt({
      categoryName: "Jewellery",
      backgroundHex: "f8e8ee",
    });
    expect(customHexPrompt).toContain("Category: Jewellery");
    expect(customHexPrompt).toContain("#F8E8EE (single solid plain pastel background)");
    expect(customHexPrompt).toContain("1024 × 1024 pixels");
    expect(customHexPrompt).toContain("mobile, tablet and desktop screens");

    const autoPrompt = buildCategoryThumbnailPrompt({
      categoryName: "Home Decor",
      backgroundHex: "",
    });
    expect(autoPrompt).toContain("Category: Home Decor");
    expect(autoPrompt).toContain(
      'Auto-select a suitable plain pastel background based on the "Home Decor" category',
    );

    render(
      <BrandingStudio
        categories={[
          { id: "cat-1", name: "Jewellery" },
          { id: "cat-2", name: "Home Decor" },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Category Thumbnails" }));
    expect(screen.getByText("Category Thumbnail Studio")).toBeTruthy();

    const categorySelect = screen.getByLabelText("Category") as HTMLSelectElement;
    fireEvent.change(categorySelect, { target: { value: "cat-2" } });

    const hexInput = screen.getByLabelText(
      "Background color hex code",
    ) as HTMLInputElement;
    fireEvent.change(hexInput, { target: { value: "#E9F5EE" } });

    fireEvent.click(screen.getByRole("button", { name: "Copy AI prompt" }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining("Category: Home Decor"),
    );
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining("#E9F5EE"),
    );
  });
});
