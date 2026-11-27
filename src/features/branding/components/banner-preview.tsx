"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CAMPAIGN_FIELD_META,
  CTA_TRANSLATIONS,
  PLATFORM_RESOLUTIONS,
  resolveOfferCopy,
  type BrandingStoreInfo,
  type CampaignFormState,
} from "@/features/branding/constants";

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getLocalizedPosterCopy(form: CampaignFormState) {
  const campaignMeta =
    CAMPAIGN_FIELD_META[form.campaignType] ??
    CAMPAIGN_FIELD_META["Product promotion"];
  const offer = resolveOfferCopy(form);

  const badge =
    form.language === "Telugu"
      ? campaignMeta.badgeTe
      : form.language === "Both"
        ? `${campaignMeta.badgeEn} · ${campaignMeta.badgeTe}`
        : campaignMeta.badgeEn;

  const headline =
    form.title.trim() ||
    (form.language === "Telugu"
      ? campaignMeta.defaultHeadlineTe
      : form.language === "Both"
        ? `${campaignMeta.defaultHeadlineEn} · ${campaignMeta.defaultHeadlineTe}`
        : campaignMeta.defaultHeadlineEn);

  const ctaTe = CTA_TRANSLATIONS[form.cta] ?? "";
  const ctaText =
    form.cta === "No call-to-action"
      ? ""
      : form.language === "Telugu" && ctaTe
        ? ctaTe
        : form.language === "Both" && ctaTe
          ? `${form.cta} · ${ctaTe}`
          : form.cta;

  const couponPrefix =
    form.language === "Telugu"
      ? "కూపన్"
      : form.language === "Both"
        ? "COUPON · కూపన్"
        : "COUPON";

  return { badge, headline, offer, ctaText, couponPrefix };
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

export function BannerPreview({
  form,
  storeInfo,
  productImageUrl,
  qrSvgDataUrl,
}: {
  form: CampaignFormState;
  storeInfo: BrandingStoreInfo;
  productImageUrl: string | null;
  qrSvgDataUrl: string;
}) {
  const [copied, setCopied] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const platform =
    PLATFORM_RESOLUTIONS.find((p) => p.id === form.platformId) ??
    PLATFORM_RESOLUTIONS[0];
  const dims = { width: platform.width, height: platform.height };
  const copy = useMemo(() => getLocalizedPosterCopy(form), [form]);
  const isLandscape = dims.width > dims.height;
  const isVerticalSafe =
    form.platformId === "whatsapp_status" ||
    form.platformId === "instagram_story" ||
    form.platformId === "reel_cover";

  const normalizedCoupon = form.couponCode.replace(/\s+/g, "").toUpperCase();
  const showCoupon = Boolean(normalizedCoupon && form.offerType !== "No offer");
  const footerLine = form.includeStoreDetails
    ? [
        storeInfo.whatsappNumber ? `WhatsApp: ${storeInfo.whatsappNumber}` : null,
        storeInfo.websiteUrl,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  async function renderBannerBlob(): Promise<Blob> {
    if (typeof document !== "undefined" && "fonts" in document) {
      await document.fonts.ready;
    }

    const canvas = document.createElement("canvas");
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    // Warm cream background + subtle top/bottom maroon borders
    ctx.fillStyle = "#FCF7F1";
    ctx.fillRect(0, 0, dims.width, dims.height);
    const barH = Math.max(8, Math.round(dims.height * 0.012));
    ctx.fillStyle = "#98134A";
    ctx.fillRect(0, 0, dims.width, barH);
    ctx.fillRect(0, dims.height - barH, dims.width, barH);

    const [logoImg, prodImg, qrImg] = await Promise.all([
      form.includeLogo ? loadImg("/main-logo-mobile.png") : Promise.resolve(null),
      productImageUrl ? loadImg(productImageUrl) : Promise.resolve(null),
      form.includeQrCode ? loadImg(qrSvgDataUrl) : Promise.resolve(null),
    ]);

    const unit = Math.min(dims.width, dims.height);
    const padX = Math.round(dims.width * 0.08);
    const safeTop = isVerticalSafe ? 250 : Math.round(dims.height * 0.07);
    const safeBottom = isVerticalSafe ? 250 : Math.round(dims.height * 0.07);
    const usableTop = safeTop;
    const usableBottom = dims.height - safeBottom;
    const usableHeight = usableBottom - usableTop;

    if (isLandscape) {
      const contentWidth = prodImg || qrImg ? dims.width * 0.56 : dims.width - padX * 2;
      let y = usableTop + Math.round(usableHeight * 0.08);
      ctx.textAlign = "left";

      if (logoImg) {
        const lh = Math.round(unit * 0.1);
        const lw = Math.round((logoImg.width / logoImg.height) * lh);
        ctx.drawImage(logoImg, padX, y, lw, lh);
        y += lh + Math.round(unit * 0.05);
      }

      ctx.fillStyle = "#800020";
      ctx.font = `700 ${Math.round(unit * 0.032)}px sans-serif`;
      ctx.fillText(copy.badge, padX, y);
      y += Math.round(unit * 0.07);

      ctx.fillStyle = "#211A1D";
      ctx.font = `700 ${Math.round(unit * 0.068)}px serif`;
      for (const line of wrapText(ctx, copy.headline, contentWidth)) {
        ctx.fillText(line, padX, y);
        y += Math.round(unit * 0.08);
      }

      if (copy.offer.primaryText) {
        ctx.fillStyle = "#98134A";
        ctx.font = `800 ${Math.round(unit * 0.075)}px sans-serif`;
        ctx.fillText(copy.offer.primaryText, padX, y + Math.round(unit * 0.02));
        y += Math.round(unit * 0.085);
      }

      if (showCoupon) {
        ctx.fillStyle = "#800020";
        ctx.font = `700 ${Math.round(unit * 0.034)}px monospace`;
        ctx.fillText(`${copy.couponPrefix}: ${normalizedCoupon}`, padX, y);
        y += Math.round(unit * 0.06);
      }

      if (copy.ctaText) {
        ctx.fillStyle = "#98134A";
        const btnH = Math.round(unit * 0.085);
        const btnW = Math.min(contentWidth, Math.round(unit * 0.52));
        ctx.beginPath();
        ctx.roundRect(padX, y, btnW, btnH, btnH / 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.font = `700 ${Math.round(unit * 0.034)}px sans-serif`;
        ctx.fillText(copy.ctaText, padX + btnW / 2, y + btnH * 0.62);
      }

      if (footerLine) {
        ctx.textAlign = "left";
        ctx.fillStyle = "#211A1D";
        ctx.font = `500 ${Math.round(unit * 0.026)}px sans-serif`;
        ctx.fillText(footerLine, padX, usableBottom);
      }

      if (prodImg) {
        const boxSize = Math.round(usableHeight * 0.72);
        const boxX = dims.width - padX - boxSize - (qrImg ? Math.round(unit * 0.22) : 0);
        const boxY = usableTop + (usableHeight - boxSize) / 2;
        const scale = Math.min(boxSize / prodImg.width, boxSize / prodImg.height);
        const dw = prodImg.width * scale;
        const dh = prodImg.height * scale;
        ctx.drawImage(prodImg, boxX + (boxSize - dw) / 2, boxY + (boxSize - dh) / 2, dw, dh);
      }

      if (qrImg) {
        const qrSize = Math.round(unit * 0.2);
        ctx.drawImage(qrImg, dims.width - padX - qrSize, usableBottom - qrSize, qrSize, qrSize);
      }
    } else {
      // Portrait / square balanced vertical distribution across full usable canvas
      ctx.textAlign = "center";
      const centerX = dims.width / 2;
      const maxTextW = dims.width - padX * 2;
      let y = usableTop;

      if (logoImg) {
        const lh = Math.round(unit * 0.09);
        const lw = Math.round((logoImg.width / logoImg.height) * lh);
        ctx.drawImage(logoImg, centerX - lw / 2, y, lw, lh);
        y += lh + Math.round(usableHeight * 0.045);
      } else {
        y += Math.round(usableHeight * 0.03);
      }

      // Gold divider line
      ctx.fillStyle = "#C9A45C";
      ctx.fillRect(centerX - Math.round(dims.width * 0.18), y, Math.round(dims.width * 0.36), 3);
      y += Math.round(usableHeight * 0.05);

      ctx.fillStyle = "#800020";
      ctx.font = `700 ${Math.round(unit * 0.032)}px sans-serif`;
      ctx.fillText(copy.badge, centerX, y);
      y += Math.round(usableHeight * 0.055);

      ctx.fillStyle = "#211A1D";
      ctx.font = `700 ${Math.round(unit * 0.064)}px serif`;
      for (const line of wrapText(ctx, copy.headline, maxTextW)) {
        ctx.fillText(line, centerX, y);
        y += Math.round(unit * 0.078);
      }

      if (prodImg) {
        const boxH = Math.round(usableHeight * 0.28);
        const boxW = Math.round(dims.width * 0.64);
        const boxY = y + Math.round(usableHeight * 0.015);
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(centerX - boxW / 2, boxY, boxW, boxH);
        const scale = Math.min((boxW - 24) / prodImg.width, (boxH - 24) / prodImg.height);
        const dw = prodImg.width * scale;
        const dh = prodImg.height * scale;
        ctx.drawImage(prodImg, centerX - dw / 2, boxY + (boxH - dh) / 2, dw, dh);
        y = boxY + boxH + Math.round(usableHeight * 0.06);
      } else {
        y += Math.round(usableHeight * 0.06);
      }

      if (copy.offer.primaryText) {
        ctx.fillStyle = "#98134A";
        ctx.font = `800 ${Math.round(unit * 0.11)}px sans-serif`;
        ctx.fillText(copy.offer.primaryText, centerX, y);
        y += Math.round(unit * 0.07);
        if (copy.offer.strikethroughText) {
          ctx.fillStyle = "#6B5E62";
          ctx.font = `600 ${Math.round(unit * 0.045)}px sans-serif`;
          const sw = ctx.measureText(copy.offer.strikethroughText).width;
          ctx.fillText(copy.offer.strikethroughText, centerX, y);
          ctx.fillRect(centerX - sw / 2, y - Math.round(unit * 0.015), sw, 3);
          y += Math.round(unit * 0.055);
        }
        if (copy.offer.subtext) {
          ctx.fillStyle = "#211A1D";
          ctx.font = `500 ${Math.round(unit * 0.036)}px sans-serif`;
          ctx.fillText(copy.offer.subtext, centerX, y);
          y += Math.round(unit * 0.06);
        }
      }

      if (showCoupon) {
        const pillW = Math.round(dims.width * 0.54);
        const pillH = Math.round(unit * 0.085);
        const pillX = centerX - pillW / 2;
        ctx.strokeStyle = "#C9A45C";
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.strokeRect(pillX, y, pillW, pillH);
        ctx.setLineDash([]);
        ctx.fillStyle = "#800020";
        ctx.font = `700 ${Math.round(unit * 0.034)}px monospace`;
        ctx.fillText(`${copy.couponPrefix}: ${normalizedCoupon}`, centerX, y + pillH * 0.62);
        y += pillH + Math.round(usableHeight * 0.05);
      }

      if (copy.ctaText) {
        const btnW = Math.round(dims.width * 0.62);
        const btnH = Math.round(unit * 0.095);
        const btnY = Math.min(y + Math.round(usableHeight * 0.02), usableBottom - btnH - (qrImg ? Math.round(unit * 0.2) : Math.round(unit * 0.07)));
        ctx.fillStyle = "#98134A";
        ctx.beginPath();
        ctx.roundRect(centerX - btnW / 2, btnY, btnW, btnH, btnH / 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `700 ${Math.round(unit * 0.036)}px sans-serif`;
        ctx.fillText(copy.ctaText, centerX, btnY + btnH * 0.62);
      }

      if (qrImg) {
        const qrSize = Math.round(unit * 0.16);
        ctx.drawImage(qrImg, centerX - qrSize / 2, usableBottom - qrSize - Math.round(unit * 0.045), qrSize, qrSize);
      }

      if (footerLine) {
        ctx.fillStyle = "#211A1D";
        ctx.font = `500 ${Math.round(unit * 0.024)}px sans-serif`;
        ctx.fillText(footerLine, centerX, usableBottom);
      }
    }

    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), "image/png");
    });
  }

  async function handleDownload() {
    setExportError(null);
    try {
      const blob = await renderBannerBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sridevi-${form.platformId}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("Could not export PNG. Please try again.");
    }
  }

  async function handleCopyBanner() {
    setExportError(null);
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        throw new Error("Unsupported");
      }
      const blob = await renderBannerBlob();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setExportError("Direct image copy is not supported in this browser. Use Download PNG.");
    }
  }

  return (
    <div
      id="poster-preview"
      className="rounded-xl border border-border bg-card p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">Preview</h2>
          <p className="text-xs text-muted-foreground">
            {dims.width} × {dims.height}
            {platform.aspectRatio ? ` · ${platform.aspectRatio}` : ""} ·{" "}
            {form.language}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Download PNG"
          onClick={handleDownload}
        >
          <Download className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex justify-center rounded-lg bg-muted/30 p-3">
        <div
          className={`flex w-full overflow-hidden rounded-lg border border-[#C9A45C]/60 bg-[#FCF7F1] text-[#211A1D] ${
            isLandscape
              ? "max-w-full flex-row items-center justify-between gap-4 p-4"
              : "max-w-[260px] flex-col items-center justify-between p-4 text-center"
          } ${isVerticalSafe ? "py-7" : ""}`}
          style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
        >
          <div
            className={`flex flex-1 flex-col justify-between gap-2 ${
              isLandscape ? "h-full text-left" : "w-full items-center"
            }`}
          >
            {form.includeLogo ? (
              <div className="space-y-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/main-logo-mobile.png"
                  alt="Sridevi Collections"
                  className={`h-7 w-auto object-contain ${isLandscape ? "" : "mx-auto"}`}
                />
                <div className={`h-px w-16 bg-[#C9A45C] ${isLandscape ? "" : "mx-auto"}`} />
              </div>
            ) : null}

            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#800020]">
                {copy.badge}
              </p>
              <h3 className="text-sm font-bold leading-snug text-[#211A1D]">
                {copy.headline}
              </h3>
            </div>

            {productImageUrl && !isLandscape ? (
              <div className="flex h-20 w-full items-center justify-center rounded bg-white p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={productImageUrl}
                  alt={copy.headline}
                  className="max-h-full w-auto object-contain"
                />
              </div>
            ) : null}

            {copy.offer.primaryText ? (
              <div className="space-y-0.5">
                <p className="text-xl font-extrabold leading-tight text-[#98134A]">
                  {copy.offer.primaryText}
                </p>
                {copy.offer.strikethroughText ? (
                  <p className="text-xs text-[#6B5E62] line-through">
                    {copy.offer.strikethroughText}
                  </p>
                ) : null}
                {copy.offer.subtext ? (
                  <p className="text-[11px] text-[#211A1D]/80">
                    {copy.offer.subtext}
                  </p>
                ) : null}
              </div>
            ) : null}

            {showCoupon ? (
              <span className="inline-block rounded border border-dashed border-[#C9A45C] bg-white/70 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#800020]">
                {copy.couponPrefix}: {normalizedCoupon}
              </span>
            ) : null}

            {copy.ctaText ? (
              <span className="inline-block rounded-full bg-[#98134A] px-3.5 py-1 text-[11px] font-semibold text-white">
                {copy.ctaText}
              </span>
            ) : null}

            {(form.includeQrCode && !isLandscape) || footerLine ? (
              <div className="space-y-1 pt-1">
                {form.includeQrCode && !isLandscape ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={qrSvgDataUrl}
                    alt="Store visit QR"
                    className="mx-auto h-11 w-11 rounded border border-border bg-white p-0.5"
                  />
                ) : null}
                {footerLine ? (
                  <p className="text-[9px] text-[#211A1D]/75">{footerLine}</p>
                ) : null}
              </div>
            ) : null}
          </div>

          {isLandscape && (productImageUrl || form.includeQrCode) ? (
            <div className="flex shrink-0 flex-col items-center gap-2">
              {productImageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={productImageUrl}
                  alt={copy.headline}
                  className="max-h-24 w-auto rounded bg-white object-contain p-1"
                />
              ) : null}
              {form.includeQrCode ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={qrSvgDataUrl}
                  alt="Store visit QR"
                  className="h-12 w-12 rounded border border-border bg-white p-0.5"
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {exportError ? (
        <p className="text-xs text-amber-800">{exportError}</p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 flex-1"
          onClick={handleCopyBanner}
        >
          {copied ? (
            <>
              <Check className="mr-1.5 h-3.5 w-3.5" /> Copied PNG
            </>
          ) : (
            <>
              <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy PNG
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 flex-1"
          onClick={handleDownload}
        >
          <Download className="mr-1.5 h-3.5 w-3.5" /> Download PNG
        </Button>
      </div>
    </div>
  );
}
