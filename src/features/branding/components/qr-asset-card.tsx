"use client";

import { useMemo, type ReactNode } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  generateQrMatrix,
  qrMatrixToPngBlob,
  qrMatrixToSvg,
} from "@/features/branding/qr";

interface QrAssetCardProps {
  title: string;
  label: string;
  icon: ReactNode;
  destinationUrl: string | null;
  emptyLabel?: string;
  foregroundColor: string;
  filename: string;
  copied: boolean;
  onCopy: (getBlob: () => Promise<Blob>, onFallbackDownload: () => void) => void;
}

export function QrAssetCard({
  title,
  label,
  icon,
  destinationUrl,
  emptyLabel = "Not set in Store Settings",
  foregroundColor,
  filename,
  copied,
  onCopy,
}: QrAssetCardProps) {
  const matrix = useMemo(
    () => (destinationUrl ? generateQrMatrix(destinationUrl, { ecc: "H" }) : null),
    [destinationUrl],
  );

  const svgDataUrl = useMemo(
    () =>
      matrix
        ? `data:image/svg+xml;utf8,${encodeURIComponent(
            qrMatrixToSvg(matrix, { quietZone: 4, fill: foregroundColor, rounded: true }),
          )}`
        : null,
    [matrix, foregroundColor],
  );

  async function downloadPng() {
    if (!matrix) return;
    const blob = await qrMatrixToPngBlob(matrix, {
      sizePx: 1024,
      quietZone: 4,
      fill: foregroundColor,
      rounded: true,
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex h-full flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5">
      <div className="space-y-3">
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border/60 bg-white p-4">
          <div className="flex aspect-square h-40 w-40 items-center justify-center">
            {svgDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={svgDataUrl}
                alt={`${title} for ${destinationUrl}`}
                width={160}
                height={160}
                className="h-40 w-40 object-contain"
              />
            ) : (
              <span className="text-center text-xs text-muted-foreground">
                {emptyLabel}
              </span>
            )}
          </div>
          <p
            className="inline-flex items-center gap-1.5 text-sm font-medium"
            style={{ color: foregroundColor }}
          >
            {icon}
            <span>{label}</span>
          </p>
        </div>
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {destinationUrl ?? emptyLabel}
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!matrix}
          className="min-h-10 flex-1 rounded-lg normal-case tracking-normal"
          onClick={() => {
            if (!matrix) return;
            onCopy(
              () =>
                qrMatrixToPngBlob(matrix, {
                  sizePx: 1024,
                  quietZone: 4,
                  fill: foregroundColor,
                  rounded: true,
                }),
              () => {
                void downloadPng();
              },
            );
          }}
        >
          {copied ? (
            <>
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Copied
            </>
          ) : (
            <>
              <Copy aria-hidden="true" className="h-3.5 w-3.5" />
              Copy QR
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!matrix}
          className="min-h-10 rounded-lg normal-case tracking-normal"
          onClick={() => {
            void downloadPng();
          }}
        >
          <Download aria-hidden="true" className="h-3.5 w-3.5" />
          PNG
        </Button>
      </div>
    </div>
  );
}
