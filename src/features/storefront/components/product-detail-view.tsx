"use client";

import { CatalogueImage } from "./catalogue-image";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, Minus, Plus, Share2, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { MAX_CART_LINES, useCart } from "@/features/cart/cart-context";
import { getDisplayDiscount } from "@/features/pricing/engine";
import { PriceDisplay } from "@/components/shared/price-display";
import type { PublicProductDetail } from "@/features/storefront/service";

interface ProductDetailViewProps {
  product: PublicProductDetail;
  children?: ReactNode;
}



export function ProductDetailView({
  product,
  children,
}: ProductDetailViewProps) {
  const { state, dispatch, hydrated } = useCart();
  const { shopping, catalogue, product: productLabels } = getDictionary(useLocale());
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.defaultVariant.id,
  );
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState("");
  const [activeImage, setActiveImage] = useState(0);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.defaultVariant;
  const maxQuantity = Math.max(1, selectedVariant.availableStock);
  const { percentOff } = getDisplayDiscount(selectedVariant.basePrice, selectedVariant.effectivePrice, selectedVariant.originalPrice);
  const isLowStock = selectedVariant.isAvailable && selectedVariant.availableStock <= selectedVariant.lowStockThreshold;

  function handleAddToCart() {
    if (!hydrated || !selectedVariant.isAvailable) return;
    if (state.items.length >= MAX_CART_LINES && !state.items.some((item) => item.variantId === selectedVariant.id)) {
      setFeedback("Your cart is full. Remove an item before adding another.");
      return;
    }
    dispatch({
      type: "ADD_ITEM",
      variantId: selectedVariant.id,
      productId: product.id,
      quantity,
      availableStock: selectedVariant.availableStock,
    });
    setFeedback("Added to cart.");
  }

  async function handleShare() {
    setShareFeedback("");
    try {
      const shareUrl = window.location.href;
      if (navigator.share) {
        await navigator.share({ title: product.name, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareFeedback(productLabels.linkCopied);
      } else {
        setShareFeedback(productLabels.shareUnavailable);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setShareFeedback(productLabels.shareUnavailable);
      }
    }
  }

  const galleryImages =
    product.images.length > 0
      ? product.images
      : product.primaryImageUrl
        ? [
            {
              id: "primary",
              secureUrl: product.primaryImageUrl,
              altText: product.name,
              isPrimary: true,
            },
          ]
        : [];
  const multipleImages = galleryImages.length > 1;
  const description = product.description?.trim();

  return (
    <div className="space-y-16 lg:space-y-12">
      <div className="space-y-6 lg:space-y-5">
        <nav
          aria-label="Breadcrumb"
          className="type-label text-muted-foreground max-lg:wrap-anywhere"
        >
          <Link href="/shop" className="hover:text-primary">
            {shopping.shop}
          </Link>{" "}
          /{" "}
          <Link
            href={`/shop?category=${product.categorySlug}`}
            className="hover:text-primary"
          >
            {shopping.categoryNames[product.categorySlug as keyof typeof shopping.categoryNames] ?? product.categoryName}
          </Link>{" "}
          / <span className="text-foreground">{product.name}</span>
        </nav>

        <div className="product-detail-layout">
          <div className="relative min-w-0">
            <div
              role={multipleImages ? "region" : undefined}
              aria-label={multipleImages ? productLabels.gallery : undefined}
              tabIndex={multipleImages ? 0 : undefined}
              onScroll={multipleImages ? (event) => {
                const { scrollLeft, clientWidth } = event.currentTarget;
                if (clientWidth > 0) {
                  setActiveImage(Math.max(0, Math.min(galleryImages.length - 1, Math.round(scrollLeft / clientWidth))));
                }
              } : undefined}
              className={`max-lg:rounded-xl lg:space-y-2 ${multipleImages ? "max-lg:flex max-lg:snap-x max-lg:snap-mandatory max-lg:overflow-x-auto max-lg:[scrollbar-width:none]" : ""}`}
            >
              {galleryImages.length > 0 ? (
                galleryImages.map((img, index) => (
                  <div
                    key={img.id}
                    className="aspect-square w-full overflow-hidden border border-border bg-card max-lg:max-h-[min(65svh,480px)] max-lg:shrink-0 max-lg:snap-start lg:rounded-(--radius-card)"
                  >
                    <CatalogueImage
                      key={img.secureUrl}
                      src={img.secureUrl}
                      alt={img.altText ?? product.name}
                      fallback={productLabels.noImageAvailable}
                      loading={index > 0 ? "lazy" : undefined}
                      className="h-full w-full object-contain p-2"
                    />
                  </div>
                ))
              ) : (
                <div className="flex aspect-square w-full items-center justify-center border border-border bg-muted text-sm text-muted-foreground max-lg:max-h-[min(65svh,480px)] lg:rounded-(--radius-card) lg:bg-card">
                  {productLabels.noImageAvailable}
                </div>
              )}
            </div>
            {percentOff > 0 && (
              <span className="pointer-events-none absolute top-2 left-2 rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-primary">
                {catalogue.discountPercent.replace("{percent}", String(percentOff))}
              </span>
            )}
            <div className="absolute top-2 right-2 z-10 flex max-w-[calc(100%-1rem)] flex-col items-end gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleShare}
                aria-label={productLabels.shareProduct}
                className="rounded-lg bg-card text-primary"
              >
                <Share2 aria-hidden="true" />
              </Button>
              <span aria-live="polite" className={shareFeedback ? "rounded-md bg-card px-2 py-1 text-xs text-foreground" : "sr-only"}>
                {shareFeedback}
              </span>
            </div>
            {multipleImages && (
              <span role="status" className="pointer-events-none absolute right-2 bottom-2 rounded-full bg-background/95 px-2.5 py-1 text-xs font-medium text-foreground tabular-nums lg:hidden">
                <span aria-hidden="true">{activeImage + 1}/{galleryImages.length}</span>
                <span className="sr-only">
                  {productLabels.imagePosition.replace("{current}", String(activeImage + 1)).replace("{total}", String(galleryImages.length))}
                </span>
              </span>
            )}
          </div>

          <div className="min-w-0 space-y-6 self-start lg:sticky lg:top-28 lg:space-y-4">
            <div className="space-y-2">
              <p className="text-[13px] leading-[1.4] font-medium text-muted-foreground lg:text-[14px]">
                {product.categoryName}
              </p>
              <h1 className="text-[clamp(1.375rem,1.125rem_+_1.4vw,1.75rem)] leading-[1.2] font-semibold tracking-tight wrap-anywhere text-foreground lg:text-[28px] xl:text-[32px]">
                {product.name}
              </h1>
              {product.brand ? (
                <p className="type-body-s text-muted-foreground">
                  {product.brand}
                </p>
              ) : null}
            </div>

            <PriceDisplay
              effectivePrice={selectedVariant.effectivePrice}
              basePrice={selectedVariant.basePrice}
              originalPrice={selectedVariant.originalPrice}
              discountName={selectedVariant.discountName}
              showDiscountPercent={false}
              savingsLabel={productLabels.saveAmount}
            />

            {isLowStock && (
              <p className="text-sm font-medium text-warning">
                {catalogue.lowStock.replace("{count}", String(selectedVariant.availableStock))}
              </p>
            )}

            {product.variants.length > 1 ? (
              <div className="space-y-2">
                <p className="type-label font-medium uppercase tracking-wider text-muted-foreground">
                  Select Option
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                        setFeedback(null);
                      }}
                      className={`min-h-11 border px-4 text-sm font-medium transition-colors ${
                        variant.id === selectedVariant.id
                          ? "border-primary bg-accent text-primary"
                          : "border-border bg-card text-foreground hover:border-primary"
                      }`}
                    >
                      {variant.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
              <div
                role="group"
                aria-label="Quantity"
                className="inline-flex min-h-11 items-center border border-border bg-card text-sm font-medium text-foreground lg:h-12 lg:shrink-0 lg:rounded-(--radius-control)"
              >
                <span className="pl-3 pr-1 text-xs uppercase text-muted-foreground">
                  {productLabels.qty}
                </span>
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={!selectedVariant.isAvailable || quantity <= 1}
                  className="inline-flex min-h-11 min-w-9 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-40 lg:h-full lg:min-w-11"
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  aria-label="Quantity"
                  min={1}
                  max={maxQuantity}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(
                      Math.min(maxQuantity, Math.max(1, Number(e.target.value) || 1)),
                    )
                  }
                  disabled={!selectedVariant.isAvailable}
                  className="w-10 bg-transparent text-center text-sm tabular-nums outline-none [appearance:textfield] lg:h-full [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                  disabled={!selectedVariant.isAvailable || quantity >= maxQuantity}
                  className="inline-flex min-h-11 min-w-9 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-40 lg:h-full lg:min-w-11"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </button>
              </div>

              <Button
                type="button"
                disabled={!hydrated || !selectedVariant.isAvailable}
                onClick={handleAddToCart}
                className="min-w-0 whitespace-normal max-lg:flex-1 max-lg:px-2 lg:h-12 lg:min-w-44 lg:rounded-(--radius-control)"
              >
                <ShoppingBag className="size-4" />
                {selectedVariant.isAvailable ? catalogue.addToCart : catalogue.soldOut}
              </Button>
            </div>

            {feedback ? (
              <p className="text-sm font-medium text-primary">{feedback}</p>
            ) : null}

            {/* Cartelle collapsible accordion rows */}
            <div className="divide-y divide-border border-y border-border">
              {description ? (
                <details open className="group py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground">
                    <span>{productLabels.productDetails}</span>
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-[length:var(--text-base)] leading-relaxed wrap-anywhere whitespace-pre-line text-muted-foreground">
                    {description}
                  </p>
                </details>
              ) : null}

              {product.comparisons.length > 0 ? (
                <details className="group py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground">
                    <span>Price Comparison</span>
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="mt-3 space-y-2">
                    {product.comparisons.map((comp) => (
                      <div
                        key={comp.id}
                        className="flex items-center justify-between border border-border bg-card px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {comp.platformName} ({comp.comparisonType})
                          </p>
                          <p className="text-muted-foreground">
                            {comp.competitorDeliveryDisplay}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">
                            ₹{comp.competitorPrice}
                          </p>
                          {comp.productSavings > 0 ? (
                            <p className="font-medium text-success-text">
                              Save ₹{comp.productSavings}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}

              <details className="group py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground">
                  <span>{productLabels.pickupOrdering}</span>
                  <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
                </summary>
                <p className="type-body-s mt-2 text-muted-foreground">
                  Send your order request on WhatsApp. The store confirms stock
                  and final total before payment or pickup.
                </p>
              </details>
            </div>
          </div>
        </div>
      </div>

      {children}
    </div>
  );
}
