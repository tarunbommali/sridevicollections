"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  ImagePlus,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BRAND_COLORS,
  CAMPAIGN_FIELD_META,
  CAMPAIGN_TYPES,
  CTA_OPTIONS,
  DEFAULT_STOREFRONT_URL,
  LANGUAGE_OPTIONS,
  MASTER_MARKETING_PROMPT,
  OFFER_TYPES,
  PLATFORM_RESOLUTIONS,
  buildCampaignPrompt,
  type BrandingStoreInfo,
  type CampaignFormState,
  type CampaignType,
  type OfferType,
} from "@/features/branding/constants";
import { BannerPreview } from "@/features/branding/components/banner-preview";
import {
  ProductImageStudio,
  type BrandingCategoryOption,
  type BrandingProductOption,
} from "@/features/branding/components/product-image-studio";
import { CategoryThumbnailStudio } from "@/features/branding/components/category-thumbnail-studio";
import { generateQrMatrix, qrMatrixToSvg } from "@/features/branding/qr";

type BrandingTab =
  | "campaigns"
  | "product-images"
  | "category-thumbnails"
  | "assets"
  | "guidelines";

const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const BRAND_ASSETS = [
  {
    key: "official-logo",
    label: "Official Transparent Logo",
    description: "Store wordmark PNG for banners, posters, and WhatsApp Status.",
    src: "/main-logo-mobile.png",
    filename: "sridevi-collections-logo.png",
  },
  {
    key: "brand-icon",
    label: "Standalone Brand Icon",
    description: "Square PNG icon/favicon for profile pictures and AI prompts.",
    src: "/favicon.png",
    filename: "sridevi-collections-icon.png",
  },
] as const;

const DEFAULT_STORE_INFO: BrandingStoreInfo = {
  storeName: "Sridevi Collections",
  websiteUrl: DEFAULT_STOREFRONT_URL,
  address: "Govindapuram, Srikakulam, Andhra Pradesh 532218",
  whatsappNumber: null,
  contactNumber: null,
  openingHours: null,
};

function qrMatrixToPngBlob(matrix: boolean[][], sizePx = 512): Promise<Blob> {
  const quietZone = 4;
  const cells = matrix.length + quietZone * 2;
  const scale = Math.max(4, Math.floor(sizePx / cells));
  const canvasSize = cells * scale;
  const canvas = document.createElement("canvas");
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas unavailable"));

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvasSize, canvasSize);
  ctx.fillStyle = "#211A1D";
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        ctx.fillRect((c + quietZone) * scale, (r + quietZone) * scale, scale, scale);
      }
    }
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to encode QR PNG"));
    }, "image/png");
  });
}

export function BrandingStudio({
  storeInfo = DEFAULT_STORE_INFO,
  categories = [],
  products = [],
}: {
  storeInfo?: BrandingStoreInfo;
  categories?: BrandingCategoryOption[];
  products?: BrandingProductOption[];
}) {
  const [activeTab, setActiveTab] = useState<BrandingTab>("campaigns");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [showMasterPrompt, setShowMasterPrompt] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedPhoto, setUploadedPhoto] = useState<{
    name: string;
    dataUrl: string;
  } | null>(null);

  const [form, setForm] = useState<CampaignFormState>({
    platformId: PLATFORM_RESOLUTIONS[0].id,
    campaignType: "Special offer",
    title: "",
    offerType: "Percentage discount",
    discountPercent: "20",
    flatDiscountAmount: "",
    specialOfferPrice: "",
    specialOriginalPrice: "",
    offerNote: "",
    couponCode: "",
    language: "English",
    cta: CTA_OPTIONS[0],
    additionalRequirements: "",
    includeLogo: true,
    includeQrCode: false,
    includeStoreDetails: Boolean(storeInfo.whatsappNumber || storeInfo.address),
  });

  const selectedPlatform =
    PLATFORM_RESOLUTIONS.find((p) => p.id === form.platformId) ??
    PLATFORM_RESOLUTIONS[0];
  const campaignMeta =
    CAMPAIGN_FIELD_META[form.campaignType] ??
    CAMPAIGN_FIELD_META["Product promotion"];

  const qrMatrix = useMemo(
    () => generateQrMatrix(storeInfo.websiteUrl),
    [storeInfo.websiteUrl],
  );
  const qrSvgDataUrl = useMemo(
    () => `data:image/svg+xml;utf8,${encodeURIComponent(qrMatrixToSvg(qrMatrix))}`,
    [qrMatrix],
  );

  const currentPrompt = buildCampaignPrompt(form, storeInfo);

  async function copyText(key: string, text: string) {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      setCopyError("Clipboard access was blocked by your browser.");
    }
  }

  async function copyPngBlob(key: string, getBlob: () => Promise<Blob>) {
    setCopyError(null);
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        throw new Error("Unsupported");
      }
      const pngBlob = await getBlob();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      setCopyError("Direct image copy is not supported here. Use Download PNG instead.");
    }
  }

  async function copyImageSrc(key: string, src: string) {
    await copyPngBlob(key, async () => {
      const res = await fetch(src);
      if (!res.ok) throw new Error("Failed to load image");
      const blob = await res.blob();
      return blob.type === "image/png"
        ? blob
        : new Blob([await blob.arrayBuffer()], { type: "image/png" });
    });
  }

  async function downloadQrPng() {
    const blob = await qrMatrixToPngBlob(qrMatrix);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sridevi-collections-visit-qr.png";
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleSelectedFile(file: File | null | undefined) {
    if (!file) return;
    setUploadError(null);
    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      setUploadError("Use a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError("Image must be 5 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setUploadedPhoto({ name: file.name, dataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  function removeUploadedPhoto() {
    setUploadedPhoto(null);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  const allStoreDetailsText = [
    storeInfo.storeName,
    `Website: ${storeInfo.websiteUrl}`,
    storeInfo.whatsappNumber ? `WhatsApp: ${storeInfo.whatsappNumber}` : null,
    `Address: ${storeInfo.address}`,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="space-y-4">
      {/* Four-tab navigation */}
      <div
        role="tablist"
        aria-label="Branding sections"
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {(
          [
            { id: "campaigns", label: "Campaigns" },
            { id: "product-images", label: "Product Images" },
            { id: "category-thumbnails", label: "Category Thumbnails" },
            { id: "assets", label: "Brand Assets" },
            { id: "guidelines", label: "Guidelines" },
          ] as const
        ).map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-11 border-b-2 px-4 text-sm font-medium transition ${
                isSelected
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {copyError ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {copyError}
        </p>
      ) : null}

      {/* Tab 1: Campaigns (Default) */}
      {activeTab === "campaigns" ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          {/* Left: Campaign form */}
          <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-5">
            <h2 className="text-lg font-semibold text-foreground">
              Create campaign
            </h2>

            {/* Group 1: Campaign details */}
            <div className="space-y-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-foreground">Platform</span>
                <select
                  value={form.platformId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, platformId: e.target.value }))
                  }
                  className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                >
                  {PLATFORM_RESOLUTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <span className="block text-xs text-muted-foreground">
                  {selectedPlatform.dimensions} pixels
                  {selectedPlatform.aspectRatio
                    ? ` · ${selectedPlatform.aspectRatio}`
                    : ""}
                </span>
              </label>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-foreground">
                  Campaign type
                </span>
                <select
                  value={form.campaignType}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      campaignType: e.target.value as CampaignType,
                    }))
                  }
                  className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                >
                  {CAMPAIGN_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-foreground">
                  {campaignMeta.fieldLabel}
                </span>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder={campaignMeta.placeholder}
                  className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
                />
              </label>

              {/* Compact drag-and-drop photo upload */}
              <div className="space-y-1.5 text-sm">
                <span className="font-medium text-foreground">
                  Product photo (optional)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Add product photo"
                  onChange={(e) => handleSelectedFile(e.target.files?.[0])}
                  className="sr-only"
                />
                {uploadedPhoto ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={uploadedPhoto.dataUrl}
                        alt={uploadedPhoto.name}
                        className="h-11 w-11 shrink-0 rounded object-contain bg-white"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {uploadedPhoto.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Replace photo
                        </button>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove photo"
                      onClick={removeUploadedPhoto}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      handleSelectedFile(e.dataTransfer.files?.[0]);
                    }}
                    className={`flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-3 text-center transition ${
                      dragActive
                        ? "border-primary bg-primary/5"
                        : "border-border bg-background hover:border-primary/60"
                    }`}
                  >
                    <ImagePlus className="h-5 w-5 text-primary" />
                    <span className="text-xs font-medium text-foreground">
                      Add product photo
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Drag and drop or browse (JPG, PNG, WebP up to 5 MB)
                    </span>
                  </button>
                )}
                {uploadError ? (
                  <p className="text-xs text-destructive">{uploadError}</p>
                ) : null}
              </div>
            </div>

            <hr className="border-border" />

            {/* Group 2: Offer details */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">
                Offer details
              </h3>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-foreground">Offer type</span>
                <select
                  value={form.offerType}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      offerType: e.target.value as OfferType,
                    }))
                  }
                  className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                >
                  {OFFER_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>

              {form.offerType === "Percentage discount" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium text-foreground">
                      Discount (%)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={form.discountPercent}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          discountPercent: e.target.value,
                        }))
                      }
                      placeholder="20"
                      className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium text-foreground">
                      Offer note (optional)
                    </span>
                    <input
                      type="text"
                      value={form.offerNote}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, offerNote: e.target.value }))
                      }
                      placeholder="e.g. on all bangles"
                      className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </label>
                </div>
              ) : null}

              {form.offerType === "Flat discount" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium text-foreground">
                      Discount amount (₹)
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={form.flatDiscountAmount}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          flatDiscountAmount: e.target.value,
                        }))
                      }
                      placeholder="100"
                      className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium text-foreground">
                      Condition (optional)
                    </span>
                    <input
                      type="text"
                      value={form.offerNote}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, offerNote: e.target.value }))
                      }
                      placeholder="e.g. on orders ₹500+"
                      className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </label>
                </div>
              ) : null}

              {form.offerType === "Special price" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium text-foreground">
                      Offer price (₹)
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={form.specialOfferPrice}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          specialOfferPrice: e.target.value,
                        }))
                      }
                      placeholder="99"
                      className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium text-foreground">
                      Original price (₹, optional)
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={form.specialOriginalPrice}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          specialOriginalPrice: e.target.value,
                        }))
                      }
                      placeholder="199"
                      className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </label>
                </div>
              ) : null}

              {form.offerType === "Buy one, get one" ||
              form.offerType === "Combo offer" ? (
                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-foreground">
                    Offer details (optional)
                  </span>
                  <input
                    type="text"
                    value={form.offerNote}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, offerNote: e.target.value }))
                    }
                    placeholder={
                      form.offerType === "Combo offer"
                        ? "e.g. 3-piece combo at ₹249"
                        : "e.g. on hair clips"
                    }
                    className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                  />
                </label>
              ) : null}

              {form.offerType !== "No offer" ? (
                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-foreground">
                    Coupon code (optional)
                  </span>
                  <input
                    type="text"
                    value={form.couponCode}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        couponCode: e.target.value.replace(/\s+/g, "").toUpperCase(),
                      }))
                    }
                    placeholder="e.g. YEARENDSALE"
                    className="min-h-11 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm uppercase text-foreground placeholder:normal-case placeholder:font-sans"
                  />
                </label>
              ) : null}
            </div>

            <hr className="border-border" />

            {/* Group 3: Design preferences */}
            <div className="space-y-3">
              <fieldset className="space-y-1.5 text-sm">
                <legend className="font-medium text-foreground">Language</legend>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const selected = form.language === lang;
                    return (
                      <label
                        key={lang}
                        className={`inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-4 text-sm font-medium transition ${
                          selected
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <input
                          type="radio"
                          name="branding-language"
                          value={lang}
                          checked={selected}
                          onChange={() =>
                            setForm((f) => ({ ...f, language: lang }))
                          }
                          className="sr-only"
                        />
                        {lang}
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-foreground">
                  Call-to-action
                </span>
                <select
                  value={form.cta}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, cta: e.target.value }))
                  }
                  className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                >
                  {CTA_OPTIONS.map((cta) => (
                    <option key={cta} value={cta}>
                      {cta}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-2 text-sm">
                <p className="font-medium text-foreground">Include in design</p>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-4">
                  <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs text-foreground">
                    <input
                      type="checkbox"
                      checked={form.includeLogo}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, includeLogo: e.target.checked }))
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    Official brand logo
                  </label>
                  <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs text-foreground">
                    <input
                      type="checkbox"
                      checked={form.includeQrCode}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, includeQrCode: e.target.checked }))
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    Website QR code
                  </label>
                  <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs text-foreground">
                    <input
                      type="checkbox"
                      checked={form.includeStoreDetails}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          includeStoreDetails: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    Store contact details
                  </label>
                </div>
              </div>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-foreground">
                  Additional instructions (optional)
                </span>
                <textarea
                  rows={2}
                  value={form.additionalRequirements}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      additionalRequirements: e.target.value,
                    }))
                  }
                  placeholder="Any special design requirements..."
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <Button
                type="button"
                className="min-h-11 w-full sm:flex-1"
                onClick={() => {
                  document
                    .getElementById("poster-preview")
                    ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }}
              >
                <Eye className="mr-1.5 h-4 w-4" /> Preview poster
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full sm:flex-1"
                onClick={() => copyText("campaign-prompt", currentPrompt)}
              >
                {copiedKey === "campaign-prompt" ? (
                  <>
                    <Check className="mr-1.5 h-4 w-4" /> Copied AI prompt
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 h-4 w-4" /> Copy AI prompt
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Right: Sticky live poster preview */}
          <div className="lg:sticky lg:top-6">
            <BannerPreview
              form={form}
              storeInfo={storeInfo}
              productImageUrl={uploadedPhoto?.dataUrl ?? null}
              qrSvgDataUrl={qrSvgDataUrl}
            />
          </div>
        </div>
      ) : null}

      {/* Tab 2: Product Images */}
      {activeTab === "product-images" ? (
        <ProductImageStudio categories={categories} products={products} />
      ) : null}

      {/* Tab 3: Category Thumbnails */}
      {activeTab === "category-thumbnails" ? (
        <CategoryThumbnailStudio categories={categories} />
      ) : null}

      {/* Tab 4: Brand Assets */}
      {activeTab === "assets" ? (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {BRAND_ASSETS.map((asset) => {
              const key = `asset-${asset.key}`;
              return (
                <div
                  key={asset.key}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex h-24 items-center justify-center rounded-lg border border-border/60 bg-[#FCF7F1] p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.src}
                        alt={asset.label}
                        className="max-h-16 w-auto object-contain"
                      />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {asset.label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {asset.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-10 flex-1"
                      onClick={() => copyImageSrc(key, asset.src)}
                    >
                      {copiedKey === key ? "Copied" : "Copy image"}
                    </Button>
                    <a
                      href={asset.src}
                      download={asset.filename}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      <Download className="h-3.5 w-3.5" /> PNG
                    </a>
                  </div>
                </div>
              );
            })}

            {/* Website QR Code card */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4">
              <div className="space-y-2.5">
                <div className="flex h-24 items-center justify-center rounded-lg border border-border/60 bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrSvgDataUrl}
                    alt={`QR code for ${storeInfo.websiteUrl}`}
                    className="h-20 w-20 object-contain"
                  />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Website QR Code
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {storeInfo.websiteUrl}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-10 flex-1"
                  onClick={() =>
                    copyPngBlob("visit-qr", () => qrMatrixToPngBlob(qrMatrix))
                  }
                >
                  {copiedKey === "visit-qr" ? "Copied" : "Copy QR"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-10"
                  onClick={downloadQrPng}
                >
                  <Download className="mr-1 h-3.5 w-3.5" /> PNG
                </Button>
              </div>
            </div>
          </div>

          {/* Store contact details (compact rows) */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Store contact details
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyText("all-store", allStoreDetailsText)}
              >
                {copiedKey === "all-store" ? "Copied all" : "Copy all store details"}
              </Button>
            </div>
            <div className="divide-y divide-border text-sm">
              {[
                { key: "url", label: "Website", value: storeInfo.websiteUrl },
                {
                  key: "wa",
                  label: "WhatsApp",
                  value: storeInfo.whatsappNumber ?? "Not set in Store Settings",
                  copyable: Boolean(storeInfo.whatsappNumber),
                },
                { key: "addr", label: "Address", value: storeInfo.address },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{row.label}</p>
                    <p className="break-words text-sm text-foreground">
                      {row.value}
                    </p>
                  </div>
                  {row.copyable !== false ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Copy ${row.label}`}
                      onClick={() => copyText(row.key, row.value)}
                    >
                      {copiedKey === row.key ? (
                        <Check className="h-4 w-4 text-primary" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          {/* Compact brand color palette */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="text-base font-semibold text-foreground">
              Brand color palette
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
              {BRAND_COLORS.map((color) => {
                const key = `color-${color.hex}`;
                return (
                  <button
                    key={color.hex}
                    type="button"
                    onClick={() => copyText(key, color.hex)}
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-background p-2 text-left hover:border-primary"
                  >
                    <span
                      className="h-7 w-7 shrink-0 rounded border border-border/60"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-foreground">
                        {color.name}
                      </span>
                      <span className="block font-mono text-[11px] text-muted-foreground">
                        {copiedKey === key ? "Copied" : color.hex}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 3: Guidelines */}
      {activeTab === "guidelines" ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Master AI Marketing Prompt
                </h2>
                <p className="text-xs text-muted-foreground">
                  Paste into ChatGPT or Gemini project instructions with your logo.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowMasterPrompt((v) => !v)}
                >
                  {showMasterPrompt ? "Hide prompt" : "View prompt"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => copyText("master-prompt", MASTER_MARKETING_PROMPT)}
                >
                  {copiedKey === "master-prompt" ? "Copied" : "Copy prompt"}
                </Button>
              </div>
            </div>
            {showMasterPrompt ? (
              <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground">
                {MASTER_MARKETING_PROMPT}
              </pre>
            ) : null}
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="text-base font-semibold text-foreground">
              Platform resolutions
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Platform</th>
                    <th className="py-2 pr-4 font-medium">Dimensions</th>
                    <th className="py-2 font-medium">Ratio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-foreground">
                  {PLATFORM_RESOLUTIONS.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 pr-4 font-medium">{p.label}</td>
                      <td className="py-2 pr-4 font-mono">{p.dimensions}</td>
                      <td className="py-2">{p.aspectRatio ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2 text-xs text-muted-foreground">
            <h2 className="text-base font-semibold text-foreground">
              Design, logo &amp; WhatsApp safe-area rules
            </h2>
            <ul className="list-disc space-y-1 pl-4">
              <li>Keep the product or headline as the focal point with balanced whitespace.</li>
              <li>Use the transparent PNG logo without a white rectangular background.</li>
              <li>Never invent prices, fake discounts, or fake countdown timers.</li>
              <li>For WhatsApp Status (1080 × 1920), reserve ~250px at top and bottom as safe areas.</li>
              <li>Always attach the scannable QR PNG rather than asking AI to redraw a QR code.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2 text-xs text-muted-foreground">
            <h2 className="text-base font-semibold text-foreground">
              Product catalogue image standards
            </h2>
            <ul className="list-disc space-y-1 pl-4">
              <li>Default resolution: 1080 × 1080px (1:1 square), centered with 75–85% product coverage.</li>
              <li>Default background: Pure white (#FFFFFF), with Warm cream (#FCF7F1) or Light grey (#EEEEEE) options.</li>
              <li>Maximum 4 images per product: 1 Primary + up to 3 additional gallery images.</li>
              <li>No watermarks, brand logos, or promotional text inside catalogue product photos.</li>
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
