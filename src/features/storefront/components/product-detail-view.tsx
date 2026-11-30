"use client";

import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, CircleCheck, Minus, Plus, Share2, ShoppingBag } from "lucide-react";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { Button } from "@/components/ui/button";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { MAX_CART_LINES, useCart } from "@/features/cart/cart-context";
import { PriceDisplay } from "@/components/shared/price-display";
import type { PublicProductDetail } from "@/features/storefront/service";
import { categoryHref } from "@/features/storefront/paths";
import { CatalogueImage } from "./catalogue-image";
import { ShareControl } from "@/components/shared/share-control";
import { websiteShareUrl } from "../website-share";
import { formatRupees } from "@/features/cart/display";

interface ProductDetailViewProps {
  product: PublicProductDetail;
  children?: ReactNode;
}

const cartActionLayout = "min-w-0 whitespace-normal max-lg:flex-1 max-lg:px-2 lg:h-12 lg:min-w-44 lg:rounded-(--radius-control)";

export function ProductDetailView({
  product,
  children,
}: ProductDetailViewProps) {
  const { state, dispatch, hydrated } = useCart();
  const { shopping, catalogue, product: productLabels } = getDictionary(useLocale());
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.defaultVariant.id,
  );
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [showCartFull, setShowCartFull] = useState(false);
  const focusCartLink = useRef(false);
  const [activeImage, setActiveImage] = useState(0);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.defaultVariant;
  const shareData = {
    title: product.name,
    text: `${product.name} · ${formatRupees(selectedVariant.effectivePrice)}`,
    url: new URL(`/products/${encodeURIComponent(product.slug)}`, websiteShareUrl()).href,
  };
  const cartItem = state.items.find((item) => item.variantId === selectedVariant.id &&
    (!item.productId || item.productId === product.id));
  const quantity = cartItem?.quantity ?? selectedQuantity;
  const stockLimit = selectedVariant.isAvailable ? Math.min(999, selectedVariant.availableStock) : 0;
  const minQuantity = cartItem ? 0 : 1;
  const maxQuantity = Math.max(1, stockLimit, cartItem?.quantity ?? 0);
  const isLowStock = selectedVariant.isAvailable && selectedVariant.availableStock <= selectedVariant.lowStockThreshold;

  function adjustQuantity(delta: -1 | 1) {
    if (cartItem) {
      dispatch({ type: "ADJUST_QUANTITY", variantId: selectedVariant.id, delta, availableStock: stockLimit });
    } else {
      setSelectedQuantity((current) => Math.max(1, Math.min(stockLimit, current + delta)));
    }
  }

  function enterQuantity(value: number) {
    if (!Number.isFinite(value)) return;
    const next = Math.max(minQuantity, Math.min(maxQuantity, Math.trunc(value)));
    if (cartItem) {
      dispatch({ type: "SET_QUANTITY", variantId: selectedVariant.id, quantity: next });
    } else {
      setSelectedQuantity(next);
    }
  }

  function handleAddToCart(event: MouseEvent<HTMLButtonElement>) {
    if (!hydrated || !selectedVariant.isAvailable || cartItem) return;
    if (state.items.length >= MAX_CART_LINES) {
      setShowCartFull(true);
      return;
    }
    focusCartLink.current = document.activeElement === event.currentTarget;
    setShowCartFull(false);
    dispatch({
      type: "ADD_ITEM",
      variantId: selectedVariant.id,
      productId: product.id,
      quantity: selectedQuantity,
      availableStock: selectedVariant.availableStock,
    });
    setSelectedQuantity(1);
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
  const categoryName = shopping.categoryNames[product.categorySlug as keyof typeof shopping.categoryNames] ?? product.categoryName;

  return (
    <div className="space-y-8 max-lg:-mx-4 max-lg:bg-card max-lg:px-4 max-lg:pb-6 lg:space-y-12">
      <div>
        <Breadcrumb items={[
          { label: shopping.shop, href: "/shop" },
          {
            label: categoryName,
            href: categoryHref(product.categorySlug),
          },
          { label: product.name },
        ]} />

        <div className="product-detail-layout">
          <div className="min-w-0">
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
              onKeyDown={multipleImages ? (event) => {
                const gallery = event.currentTarget;
                if (gallery.scrollWidth <= gallery.clientWidth || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
                event.preventDefault();
                gallery.scrollBy({ left: event.key === "ArrowRight" ? gallery.clientWidth : -gallery.clientWidth });
              } : undefined}
              className={`bg-card lg:divide-y lg:divide-border ${multipleImages ? "max-lg:flex max-lg:snap-x max-lg:snap-mandatory max-lg:overflow-x-auto max-lg:[scrollbar-width:none]" : ""}`}
            >
              {galleryImages.length > 0 ? (
                galleryImages.map((img, index) => (
                  <div
                    key={img.id}
                    className="aspect-square w-full overflow-hidden max-lg:max-h-svh max-lg:shrink-0 max-lg:snap-start"
                  >
                    <CatalogueImage
                      key={img.secureUrl}
                      src={img.secureUrl}
                      alt={img.altText ?? product.name}
                      fallback={productLabels.noImageAvailable}
                      loading={index > 0 ? "lazy" : undefined}
                      sizes="(min-width: 1024px) 520px, 100vw"
                      className="h-full w-full object-contain"
                    />
                  </div>
                ))
              ) : (
                <div className="flex aspect-square w-full items-center justify-center text-sm text-muted-foreground max-lg:max-h-svh">
                  {productLabels.noImageAvailable}
                </div>
              )}
            </div>
            {multipleImages && (
              <div className="flex items-center justify-center gap-2 py-3 lg:hidden">
                {galleryImages.map((img, index) => (
                  <span key={img.id} aria-hidden="true" data-current={index === activeImage}
                    className="size-2 rounded-full bg-border data-[current=true]:bg-primary" />
                ))}
                <span role="status" className="sr-only">
                  {productLabels.imagePosition.replace("{current}", String(activeImage + 1)).replace("{total}", String(galleryImages.length))}
                </span>
              </div>
            )}
          </div>

          <div className="min-w-0 self-start lg:sticky lg:top-28">
            <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1">
              <p className="text-[13px] leading-[1.4] font-medium text-muted-foreground lg:text-[14px]">
                {categoryName}
              </p>
              <ShareControl label={productLabels.shareProduct} getData={() => shareData}>{(share) => (
                <Button type="button" variant="ghost" size="icon" onClick={share}
                  aria-label={productLabels.shareProduct} className="col-start-2 row-span-2 row-start-1 rounded-lg text-primary">
                  <Share2 aria-hidden="true" />
                </Button>
              )}</ShareControl>
              <h1 className="col-start-1 text-[clamp(1.375rem,1.125rem_+_1.4vw,1.75rem)] leading-[1.25] font-semibold tracking-tight wrap-anywhere text-foreground lg:text-[28px] xl:text-[32px]">
                {product.name}
              </h1>
              {product.brand ? (
                <p className="col-start-1 type-body-s text-muted-foreground">
                  {product.brand}
                </p>
              ) : null}
            </header>

            <div className="space-y-2 pb-4 pt-3">
              <PriceDisplay
                effectivePrice={selectedVariant.effectivePrice}
                basePrice={selectedVariant.basePrice}
                originalPrice={selectedVariant.originalPrice}
                discountName={selectedVariant.discountName}
                discountPercentLabel={catalogue.discountPercent}
                savingsLabel={productLabels.saveAmount}
              />

              {isLowStock && (
                <p className="text-sm font-medium text-warning">
                  {catalogue.lowStock.replace("{count}", String(selectedVariant.availableStock))}
                </p>
              )}
            </div>

            <div className="space-y-3 border-t border-border py-4">
              {product.variants.length > 1 ? (
                <div className="space-y-2">
                  <p className="type-label font-medium text-muted-foreground">
                    Select option
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((variant) => (
                      <button
                        key={variant.id}
                        type="button"
                        aria-pressed={variant.id === selectedVariant.id}
                        onClick={() => {
                          setSelectedVariantId(variant.id);
                          setSelectedQuantity(1);
                          setShowCartFull(false);
                        }}
                        className={`min-h-11 rounded-lg border px-4 text-sm font-medium transition-colors ${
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
                  aria-label={productLabels.quantity}
                  className="inline-flex min-h-11 items-center border border-border bg-card text-sm font-medium text-foreground lg:h-12 lg:shrink-0 lg:rounded-(--radius-control)"
                >
                  <span className="pl-3 pr-1 text-xs uppercase text-muted-foreground">
                    {productLabels.qty}
                  </span>
                  <button
                    type="button"
                    aria-label={productLabels.decreaseQuantity}
                    onClick={() => adjustQuantity(-1)}
                    disabled={!cartItem && (!selectedVariant.isAvailable || quantity <= 1)}
                    className="inline-flex min-h-11 min-w-9 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-40 lg:h-full lg:min-w-11"
                  >
                    <Minus className="size-3.5" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    aria-label={productLabels.quantity}
                    min={minQuantity}
                    max={maxQuantity}
                    value={quantity}
                    onChange={(event) => enterQuantity(event.currentTarget.valueAsNumber)}
                    disabled={!cartItem && !selectedVariant.isAvailable}
                    className="w-10 bg-transparent text-center text-sm tabular-nums outline-none [appearance:textfield] lg:h-full [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    aria-label={productLabels.increaseQuantity}
                    onClick={() => adjustQuantity(1)}
                    disabled={quantity >= stockLimit}
                    className="inline-flex min-h-11 min-w-9 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-40 lg:h-full lg:min-w-11"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </button>
                </div>

                {cartItem ? (
                  <Link href="/cart" ref={(link) => {
                    if (link && focusCartLink.current) {
                      focusCartLink.current = false;
                      link.focus({ preventScroll: true });
                    }
                  }} className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-primary bg-card px-5 py-2 text-center text-[length:var(--storefront-control-size,14px)] leading-[1.3] font-medium text-primary transition-colors hover:bg-accent ${cartActionLayout}`}>
                    <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
                    {catalogue.goToCart}
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </Link>
                ) : (
                  <Button type="button" disabled={!hydrated || !selectedVariant.isAvailable}
                    onClick={handleAddToCart} className={cartActionLayout}>
                    <ShoppingBag className="size-4" aria-hidden="true" />
                    {selectedVariant.isAvailable ? catalogue.addToCart : catalogue.soldOut}
                  </Button>
                )}
              </div>

              {showCartFull && !cartItem ? (
                <p role="status" className="text-sm font-medium text-primary">{catalogue.cartFull}</p>
              ) : null}
            </div>

            <div className="divide-y divide-border border-t border-border">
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
                  <div className="mt-2 divide-y divide-border">
                    {product.comparisons.map((comp) => (
                      <div
                        key={comp.id}
                        className="flex items-start justify-between gap-3 py-2 text-xs"
                      >
                        <div className="min-w-0 wrap-anywhere">
                          <p className="font-medium text-foreground">
                            {comp.platformName} ({comp.comparisonType})
                          </p>
                          <p className="text-muted-foreground">
                            {comp.competitorDeliveryDisplay}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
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
