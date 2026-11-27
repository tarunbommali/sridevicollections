"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PriceDisplay } from "@/components/shared/price-display";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { MAX_CART_LINES, useCart } from "@/features/cart/cart-context";
import type { PublicProductCardItem } from "@/features/storefront/service";
import { CatalogueImage } from "./catalogue-image";

interface ProductCardProps {
  product: PublicProductCardItem;
  eagerImage?: boolean;
}

const CARD_IMAGE_SIZES = "(min-width: 1024px) 340px, (min-width: 768px) 480px, 50vw";

export function ProductCard({ product, eagerImage = false }: ProductCardProps) {
  const { state, hydrated, dispatch } = useCart();
  const { catalogue } = getDictionary(useLocale());
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.defaultVariant.isAvailable ? product.defaultVariant.id
      : product.variants.find((variant) => variant.isAvailable)?.id ?? product.defaultVariant.id,
  );
  const [feedback, setFeedback] = useState("");
  const [showAlternate, setShowAlternate] = useState(false);
  const v = product.variants.find((variant) => variant.id === selectedVariantId) ?? product.defaultVariant;
  const cartItem = state.items.find((item) => item.variantId === v.id);
  const remaining = v.isAvailable ? Math.max(0, Math.min(v.availableStock, 999) - (cartItem?.quantity ?? 0)) : 0;

  function addToCart(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || remaining < 1) return;
    if (!cartItem && state.items.length >= MAX_CART_LINES) {
      setFeedback(catalogue.cartFull);
      return;
    }
    dispatch({
      type: "ADD_ITEM", variantId: v.id, productId: product.id,
      quantity: 1, availableStock: v.availableStock,
    });
    setFeedback(catalogue.addedToCart);
  }

  const buttonLabel = !v.isAvailable
    ? catalogue.soldOut
    : remaining === 0
      ? catalogue.inCart
      : catalogue.addToCart;
  const isLowStock = v.isAvailable && v.availableStock <= v.lowStockThreshold;

  return (
    <article
      className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-border bg-card transition-opacity duration-150 ${
        !product.hasStock ? "opacity-70" : ""
      }`}
    >
      <Link href={`/products/${product.slug}`} className="group block" onPointerEnter={(event) => {
        if (product.secondaryImageUrl && event.pointerType === "mouse") setShowAlternate(true);
      }}>
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-muted">
          {product.primaryImageUrl ? (
            <>
              <CatalogueImage
                key={`primary:${product.primaryImageUrl}`}
                src={product.primaryImageUrl}
                alt={product.name}
                fallback={catalogue.noImage}
                sizes={CARD_IMAGE_SIZES}
                loading={eagerImage ? "eager" : "lazy"}
                className="h-full w-full object-cover object-top"
              />
              {showAlternate && product.secondaryImageUrl ? (
                <CatalogueImage
                  key={`secondary:${product.secondaryImageUrl}`}
                  src={product.secondaryImageUrl}
                  alt={`${product.name} alternate view`}
                  sizes={CARD_IMAGE_SIZES}
                  className="absolute inset-0 h-full w-full object-cover object-top opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                />
              ) : null}
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
              {catalogue.noImage}
            </div>
          )}

          {!v.isAvailable ? (
            <span className="absolute top-2 left-2 z-10 inline-flex rounded-full bg-background/90 px-2.5 py-0.5 text-xs font-medium text-muted-foreground shadow-xs">
              {catalogue.soldOut}
            </span>
          ) : isLowStock ? (
            <span className="absolute top-2 left-2 z-10 inline-flex rounded-full bg-amber-100/95 px-2.5 py-0.5 text-xs font-medium text-amber-900 shadow-xs">
              Low stock: Only {v.availableStock} left!
            </span>
          ) : null}
        </div>

        <div className="px-2.5 pt-2">
          <h3 className="truncate text-sm font-medium text-foreground transition-colors duration-150 group-hover:text-primary">
            {product.name}
          </h3>
        </div>
      </Link>

      <div className="px-2.5 pt-1.5 pb-2.5">
        <form onSubmit={addToCart} className="space-y-2">
          {product.variants.length > 1 && (
            <select
              aria-label={`Variant for ${product.name}`}
              value={v.id}
              onChange={(event) => {
                setSelectedVariantId(event.target.value);
                setFeedback("");
              }}
              className="min-h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-xs"
            >
              {product.variants.map((variant) => (
                <option key={variant.id} value={variant.id} disabled={!variant.isAvailable}>
                  {variant.name}
                </option>
              ))}
            </select>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <PriceDisplay
                effectivePrice={v.effectivePrice}
                basePrice={v.basePrice}
                originalPrice={v.originalPrice}
                discountName={v.discountName}
              />
            </div>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={!hydrated || remaining === 0}
              aria-label={buttonLabel}
              title={buttonLabel}
              className="h-9 shrink-0 rounded-full border-foreground/75 bg-background px-3.5 text-foreground hover:border-primary hover:bg-accent hover:text-primary"
            >
              {remaining === 0 && v.isAvailable ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <ShoppingCart className="size-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </form>
        {feedback ? (
          <p role="status" className="mt-1 text-xs text-muted-foreground">
            {feedback}
          </p>
        ) : null}
      </div>
    </article>
  );
}
