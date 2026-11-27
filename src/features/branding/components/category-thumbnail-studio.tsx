"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BrandingCategoryOption } from "@/features/branding/components/product-image-studio";
import {
  CATEGORY_THUMBNAIL_PASTEL_PRESETS,
  buildCategoryThumbnailPrompt,
  normalizeHexColor,
} from "@/features/branding/category-thumbnail-constants";

const CUSTOM_CATEGORY_VALUE = "__custom__";

export function CategoryThumbnailStudio({
  categories,
}: {
  categories: BrandingCategoryOption[];
}) {
  const [categoryId, setCategoryId] = useState<string>(
    categories[0]?.id ?? CUSTOM_CATEGORY_VALUE,
  );
  const [customCategoryName, setCustomCategoryName] = useState("");
  const [backgroundHex, setBackgroundHex] = useState("#F8E8EE");
  const [copied, setCopied] = useState(false);
  const [clipboardError, setClipboardError] = useState<string | null>(null);

  const isCustomCategory =
    categories.length === 0 || categoryId === CUSTOM_CATEGORY_VALUE;

  const selectedCategoryName = useMemo(() => {
    if (isCustomCategory) {
      return customCategoryName.trim() || "Store category";
    }
    return (
      categories.find((c) => c.id === categoryId)?.name ?? "Store category"
    );
  }, [categories, categoryId, customCategoryName, isCustomCategory]);

  const normalizedHex = useMemo(
    () => normalizeHexColor(backgroundHex),
    [backgroundHex],
  );
  const hasInvalidHex =
    backgroundHex.trim().length > 0 && normalizedHex === null;

  const promptText = useMemo(
    () =>
      buildCategoryThumbnailPrompt({
        categoryName: selectedCategoryName,
        backgroundHex,
      }),
    [selectedCategoryName, backgroundHex],
  );

  async function copyPrompt() {
    setClipboardError(null);
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setClipboardError(
        "Clipboard access was blocked. Please select and copy the prompt manually.",
      );
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      {/* Left Column: Category & Background Color Hex Input */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Category Thumbnail Studio
          </h2>
          <p className="text-xs text-muted-foreground">
            Generate a clean 1024 × 1024 (1:1) category thumbnail prompt suited
            for mobile, tablet, and desktop screens.
          </p>
        </div>

        <div className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-foreground">Category</span>
            <select
              aria-label="Category"
              value={isCustomCategory ? CUSTOM_CATEGORY_VALUE : categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
              <option value={CUSTOM_CATEGORY_VALUE}>
                Other / custom category
              </option>
            </select>
          </label>

          {isCustomCategory ? (
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-foreground">
                Custom category name
              </span>
              <input
                type="text"
                aria-label="Custom category name"
                value={customCategoryName}
                onChange={(e) => setCustomCategoryName(e.target.value)}
                placeholder="e.g. Jewellery, Bangles, Gift Items"
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
              />
            </label>
          ) : null}

          <div className="space-y-2">
            <div className="space-y-1 text-sm">
              <label
                htmlFor="category-bg-hex"
                className="block font-medium text-foreground"
              >
                Background color hex code
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Pick background color"
                  value={normalizedHex ?? "#F8E8EE"}
                  onChange={(e) =>
                    setBackgroundHex(e.target.value.toUpperCase())
                  }
                  className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1"
                />
                <input
                  id="category-bg-hex"
                  type="text"
                  aria-label="Background color hex code"
                  value={backgroundHex}
                  onChange={(e) => setBackgroundHex(e.target.value)}
                  placeholder="#F8E8EE (or leave blank for auto)"
                  maxLength={7}
                  className="min-h-11 flex-1 rounded-lg border border-border bg-background px-3 font-mono text-sm text-foreground placeholder:font-sans placeholder:text-muted-foreground"
                />
                {backgroundHex.trim() ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11 shrink-0"
                    onClick={() => setBackgroundHex("")}
                  >
                    Auto
                  </Button>
                ) : null}
              </div>
            </div>

            {hasInvalidHex ? (
              <p className="text-xs text-amber-700">
                Enter a valid hex code like #F8E8EE, or clear the field to
                auto-select a pastel background.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {normalizedHex
                  ? `Using solid pastel background ${normalizedHex}.`
                  : "Leave blank to let AI auto-select a matching plain pastel background."}
              </p>
            )}

            <div className="flex flex-wrap gap-1.5 pt-1">
              {CATEGORY_THUMBNAIL_PASTEL_PRESETS.map((preset) => {
                const selected = normalizedHex === preset.hex;
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setBackgroundHex(preset.hex)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:border-primary/60"
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-border/80"
                      style={{ backgroundColor: preset.hex }}
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <Button
          type="button"
          className="min-h-11 w-full"
          onClick={copyPrompt}
        >
          {copied ? (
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

      {/* Right Column: Generated AI Prompt */}
      <div className="space-y-4">
        {clipboardError ? (
          <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {clipboardError}
          </p>
        ) : null}

        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Sparkles className="h-4 w-4 text-primary" />
                Generated AI prompt
              </h3>
              <p className="text-xs text-muted-foreground">
                Copy this prompt and paste with your reference image into
                ChatGPT, Gemini, or your image editor.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={copyPrompt}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <pre className="max-h-[32rem] overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground">
            {promptText}
          </pre>
        </div>
      </div>
    </div>
  );
}
