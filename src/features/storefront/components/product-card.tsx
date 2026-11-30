"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { MAX_CART_LINES, useCart } from "@/features/cart/cart-context";
import { getDisplayDiscount } from "@/features/pricing/engine";
import type { PublicProductCardItem } from "@/features/storefront/service";
import { CatalogueImage } from "./catalogue-image";

interface ProductCardProps {
  product: PublicProductCardItem;
  eagerImage?: boolean;
}

const CARD_IMAGE_SIZES = "(min-width: 1024px) 250px, (min-width: 640px) 33vw, 50vw";

export function ProductCard({ product, eagerImage = false }: ProductCardProps) {
  const { state, hydrated, dispatch } = useCart();
  const { catalogue } = getDictionary(useLocale());
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.defaultVariant.isAvailable ? product.defaultVariant.id
      : product.variants.find((variant) => variant.isAvailable)?.id ?? product.defaultVariant.id,
  );
  const [feedback, setFeedback] = useState<"added" | "full" | null>(null);
  const [showAlternate, setShowAlternate] = useState(false);
  const v = product.variants.find((variant) => variant.id === selectedVariantId) ?? product.defaultVariant;
  const cartItem = state.items.find((item) => item.variantId === v.id);
  const remaining = v.isAvailable ? Math.max(0, Math.min(v.availableStock, 999) - (cartItem?.quantity ?? 0)) : 0;

  function addToCart(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || remaining < 1) return;
    if (!cartItem && state.items.length >= MAX_CART_LINES) {
      setFeedback("full");
      return;
    }
    dispatch({
      type: "ADD_ITEM", variantId: v.id, productId: product.id,
      quantity: 1, availableStock: v.availableStock,
    });
    setFeedback("added");
  }

  const buttonLabel = cartItem
    ? remaining > 0 ? catalogue.addAnotherProductToCart.replace("{product}", product.name) : catalogue.inCart
    : v.isAvailable ? catalogue.addProductToCart.replace("{product}", product.name) : catalogue.soldOut;
  const isLowStock = v.isAvailable && v.availableStock <= v.lowStockThreshold;
  const { referencePrice, savingsPerUnit, percentOff } = getDisplayDiscount(v.basePrice, v.effectivePrice, v.originalPrice);

  return (
    <article className="relative flex min-w-0 flex-col overflow-hidden rounded-[10px] border border-border bg-card md:rounded-xl">
      <Link href={`/products/${product.slug}`} className="group block" onPointerEnter={(event) => {
        if (product.secondaryImageUrl && event.pointerType === "mouse") setShowAlternate(true);
      }}>
        <div className="relative aspect-square w-full overflow-hidden bg-card">
          {product.primaryImageUrl ? (
            <>
              <CatalogueImage
                key={`primary:${product.primaryImageUrl}`}
                src={product.primaryImageUrl}
                alt={product.name}
                fallback={catalogue.noImage}
                sizes={CARD_IMAGE_SIZES}
                loading={eagerImage ? "eager" : "lazy"}
                className="h-full w-full object-contain p-1.5"
              />
              {showAlternate && product.secondaryImageUrl ? (
                <CatalogueImage
                  key={`secondary:${product.secondaryImageUrl}`}
                  src={product.secondaryImageUrl}
                  alt=""
                  sizes={CARD_IMAGE_SIZES}
                  className="absolute inset-0 h-full w-full bg-card object-contain p-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 motion-reduce:transition-none"
                />
              ) : null}
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
              {catalogue.noImage}
            </div>
          )}

          {savingsPerUnit > 0 && (
            <span className="absolute top-1.5 left-1.5 rounded bg-accent px-1.5 py-0.5 text-[11px] font-semibold leading-tight text-primary">
              {catalogue.discountPercent.replace("{percent}", percentOff > 0 ? String(percentOff) : "<1")}
            </span>
          )}
          {(!v.isAvailable || isLowStock) && (
            <span className="absolute bottom-1.5 left-1.5 max-w-[calc(100%-0.75rem)] rounded bg-background px-1.5 py-0.5 text-[11px] font-medium leading-tight text-foreground">
              {v.isAvailable ? catalogue.lowStock.replace("{count}", String(v.availableStock)) : catalogue.soldOut}
            </span>
          )}
        </div>

        <div className="px-2.5 pt-2.5 lg:px-3 lg:pt-3">
          <h3 className="line-clamp-2 text-[14px] leading-[18px] font-medium wrap-anywhere text-foreground transition-colors group-hover:text-primary max-lg:min-h-9 md:text-sm lg:text-[15px] lg:leading-5">
            {product.name}
          </h3>
        </div>
      </Link>

      <div className="mt-auto px-2.5 pt-1 pb-2.5 lg:px-3 lg:pb-3">
        <form onSubmit={addToCart} className="space-y-1.5">
          {product.variants.length > 1 && (
            <select
              aria-label={catalogue.variantForProduct.replace("{product}", product.name)}
              value={v.id}
              onChange={(event) => {
                setSelectedVariantId(event.target.value);
                setFeedback(null);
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
          <div className="flex items-center justify-between gap-1.5">
            <div className="min-w-0 wrap-anywhere tabular-nums lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-2">
              <p className="text-[16px] leading-tight font-semibold text-primary md:text-[17px] lg:text-[18px]">₹{v.effectivePrice}</p>
              {savingsPerUnit > 0 && <s className="block text-xs leading-tight text-muted-foreground lg:text-[13px]">₹{referencePrice}</s>}
            </div>
            <Button
              type="submit"
              size="icon"
              variant={cartItem ? null : "default"}
              disabled={!hydrated || remaining === 0}
              aria-label={buttonLabel}
              title={buttonLabel}
              className={`shrink-0 rounded-lg ${cartItem ? "bg-success/10 text-success-text hover:bg-success/15 disabled:opacity-100" : ""}`}
            >
              <span className="relative inline-flex" aria-hidden="true">
                <ShoppingCart className="size-4" />
                {cartItem && (
                  <span className="absolute -top-1 -right-1 grid size-3 place-items-center rounded-full bg-success text-card ring-1 ring-card">
                    <Check className="size-2!" strokeWidth={3} />
                  </span>
                )}
              </span>
            </Button>
          </div>
        </form>
        <p role="status" className={feedback === "full" ? "mt-1 text-xs text-muted-foreground" : "sr-only"}>
          {feedback === "added" ? catalogue.addedToCart : feedback === "full" ? catalogue.cartFull : ""}
        </p>
      </div>
    </article>
  );
}
