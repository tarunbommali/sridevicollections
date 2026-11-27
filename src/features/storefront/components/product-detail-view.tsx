"use client";

import { CatalogueImage } from "./catalogue-image";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Minus, Plus, Share2, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { MAX_CART_LINES, useCart } from "@/features/cart/cart-context";
import { PriceDisplay } from "@/components/shared/price-display";
import { StockIndicator } from "@/components/shared/stock-indicator";
import { ProductCard } from "@/features/storefront/components/product-card";
import type {
  PublicProductCardItem,
  PublicProductDetail,
} from "@/features/storefront/service";

interface ProductDetailViewProps {
  product: PublicProductDetail;
  relatedProducts?: PublicProductCardItem[];
}



export function ProductDetailView({
  product,
  relatedProducts = [],
}: ProductDetailViewProps) {
  const { state, dispatch, hydrated } = useCart();
  const { shopping, catalogue, product: productLabels } = getDictionary(useLocale());
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.defaultVariant.id,
  );
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.defaultVariant;
  const maxQuantity = Math.max(1, selectedVariant.availableStock);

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
    const shareUrl = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: product.name, url: shareUrl });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setFeedback("Product link copied.");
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

  return (
    <div className="space-y-16">
      <div className="space-y-6">
        <nav
          aria-label="Breadcrumb"
          className="type-label text-muted-foreground"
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

        {/* Cartelle asymmetric 2-column layout: stacked left gallery + sticky right info */}
        <div className="grid gap-8 lg:grid-cols-[1.55fr_1fr] lg:gap-12">
          {/* Vertical stacked image gallery */}
          <div className="order-2 space-y-2 lg:order-1">
            {galleryImages.length > 0 ? (
              galleryImages.map((img) => (
                <div
                  key={img.id}
                  className="aspect-[3/4] w-full overflow-hidden border border-border bg-muted"
                >
                  <CatalogueImage
                    key={img.secureUrl}
                    src={img.secureUrl}
                    alt={img.altText ?? product.name}
                    fallback={productLabels.noImageAvailable}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              ))
            ) : (
              <div className="flex aspect-square w-full items-center justify-center border border-border bg-muted text-sm text-muted-foreground">
                {productLabels.noImageAvailable}
              </div>
            )}
          </div>

          {/* Sticky right product info column */}
          <div className="order-1 space-y-6 self-start lg:sticky lg:top-28 lg:order-2">
            <div className="space-y-2">
              <p className="type-label font-medium text-primary">
                {product.categoryName}
              </p>
              <h1 className="type-h3 font-medium tracking-tight text-foreground">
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
            />

            <StockIndicator
              availableStock={selectedVariant.availableStock}
              lowStockThreshold={selectedVariant.lowStockThreshold}
              isExpired={selectedVariant.isExpired}
              sellingUnit={selectedVariant.sellingUnit}
            />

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
                          : "border-border bg-white text-foreground hover:border-primary"
                      }`}
                    >
                      {variant.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Quantity"
                className="inline-flex min-h-11 items-center border border-border bg-white text-sm font-medium text-foreground"
              >
                <span className="pl-3 pr-1 text-xs uppercase text-muted-foreground">
                  {productLabels.qty}
                </span>
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={!selectedVariant.isAvailable || quantity <= 1}
                  className="inline-flex min-h-11 min-w-9 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-40"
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
                  className="w-10 bg-transparent text-center text-sm tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                  disabled={!selectedVariant.isAvailable || quantity >= maxQuantity}
                  className="inline-flex min-h-11 min-w-9 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </button>
              </div>

              <Button
                type="button"
                disabled={!hydrated || !selectedVariant.isAvailable}
                onClick={handleAddToCart}
                className="flex-1"
              >
                <ShoppingBag className="size-4" />
                {selectedVariant.isAvailable ? catalogue.addToCart : catalogue.soldOut}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleShare}
                aria-label={productLabels.shareProduct}
              >
                <Share2 className="size-4" />
              </Button>
            </div>

            {feedback ? (
              <p className="text-sm font-medium text-primary">{feedback}</p>
            ) : null}

            {/* Cartelle collapsible accordion rows */}
            <div className="divide-y divide-border border-y border-border">
              {product.description ? (
                <details open className="group py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground">
                    <span>{productLabels.productDetails}</span>
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="type-body-s mt-2 whitespace-pre-line text-muted-foreground">
                    {product.description}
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
                        className="flex items-center justify-between border border-border bg-white px-3 py-2 text-xs"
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
                            <p className="font-medium text-emerald-700">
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

      {/* Cartelle "Browse more" 3-column related products */}
      {relatedProducts.length > 0 ? (
        <section className="space-y-6 border-t border-border pt-10">
          <div className="flex items-end justify-between">
            <h2 className="type-h2 font-bold tracking-tight text-foreground">
              Browse more
            </h2>
            <Link
              href="/shop"
              className="type-label font-medium uppercase tracking-wider text-primary hover:underline"
            >
              View more
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-4 lg:grid-cols-3 lg:gap-x-6">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
