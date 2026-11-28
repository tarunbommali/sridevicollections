"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, MoreVertical, Pencil } from "lucide-react";
import type { ProductStatusAction } from "@/features/products/schemas";
import type { ProductWithVariants } from "@/features/products/service";

interface ProductRowActionsProps {
  product: ProductWithVariants;
  onStatusAction: (id: string, action: ProductStatusAction) => void;
  onMerge?: (product: ProductWithVariants) => void;
  onConvertVariant?: (product: ProductWithVariants) => void;
}

export function ProductRowActions({
  product,
  onStatusAction,
  onMerge,
  onConvertVariant,
}: ProductRowActionsProps) {
  const [open, setOpen] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
      setConfirmArchive(false);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setConfirmArchive(false);
        triggerRef.current?.focus();
      }
    }
    function handleScroll() {
      setOpen(false);
      setConfirmArchive(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open]);

  function toggleMenu() {
    if (open) {
      setOpen(false);
      setConfirmArchive(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 176;
      const left = Math.min(
        window.innerWidth - menuWidth - 8,
        Math.max(8, rect.left),
      );
      const top = Math.min(window.innerHeight - 190, rect.bottom + 4);
      setMenuPos({ top, left });
    }
    setConfirmArchive(false);
    setOpen(true);
  }

  return (
    <div className="inline-flex items-center gap-1">
      <Link
        href={`/admin/products/${product.id}/edit`}
        aria-label={`Edit ${product.name}`}
        title={`Edit ${product.name}`}
        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <Pencil aria-hidden="true" className="size-4" />
      </Link>

      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Actions for ${product.name}`}
        title={`Actions for ${product.name}`}
        onClick={toggleMenu}
        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
      >
        <MoreVertical aria-hidden="true" className="size-4" />
      </button>

      {open &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${product.name}`}
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-44 rounded-lg border border-border bg-card p-1 text-left shadow-lg"
          >
            {product.status === "published" && (
              <Link
                href={`/products/${encodeURIComponent(product.slug)}`}
                target="_blank"
                rel="noreferrer"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <span>View product</span>
                <ExternalLink aria-hidden="true" className="size-3.5 text-muted-foreground" />
              </Link>
            )}

            {product.status === "published" ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onStatusAction(product.id, "unpublish");
                }}
                className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted"
              >
                Unpublish
              </button>
            ) : product.status === "archived" ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onStatusAction(product.id, "restore");
                }}
                className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted"
              >
                Restore
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onStatusAction(product.id, "publish");
                }}
                className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50"
              >
                Publish
              </button>
            )}

            {product.status === "draft" && (onMerge || onConvertVariant) && (
              <div className="my-1 border-t border-border pt-1">
                {onMerge && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onMerge(product);
                    }}
                    className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted"
                  >
                    Merge with product
                  </button>
                )}
                {onConvertVariant && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onConvertVariant(product);
                    }}
                    className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted"
                  >
                    Convert to variant
                  </button>
                )}
              </div>
            )}

            {product.status !== "archived" && (
              confirmArchive ? (
                <div className="mt-1 space-y-1 border-t border-border pt-1">
                  <p className="px-2 text-[11px] text-muted-foreground">Archive this product?</p>
                  <div className="flex gap-1 px-1 pb-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setConfirmArchive(false);
                        onStatusAction(product.id, "archive");
                      }}
                      className="flex-1 rounded bg-destructive px-2 py-1 text-[11px] font-medium text-destructive-foreground"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmArchive(false)}
                      className="flex-1 rounded border border-border px-2 py-1 text-[11px] font-medium text-foreground"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setConfirmArchive(true)}
                  className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-destructive hover:bg-destructive/10"
                >
                  Archive
                </button>
              )
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
