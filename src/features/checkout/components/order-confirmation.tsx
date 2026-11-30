"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/feedback/inline-error";
import { useCart } from "@/features/cart/cart-context";
import { ORDERS_KEY, ORDER_DRAFT_KEY, getOrderPriceBreakdown, readLocalOrders, type LocalOrder } from "@/features/checkout/local-orders";
import type { ValidatedCartResponse } from "@/features/checkout/service";
import { CHECKOUT_CONTACT_KEY } from "@/features/checkout/contact-draft";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { WebsiteShareButton } from "@/features/storefront/components/website-share-button";

type Draft = { id: string; url: string; message: string };
type PreparedCheckout = Pick<ValidatedCartResponse, "lineDetails" | "pricing" | "delivery" | "giftPacking" | "totalSavings" | "grandTotal"> & {
  whatsappUrl: string;
  message: string;
  language: "en" | "te";
};
const OrderContext = createContext<{
  pending: boolean;
  resume: () => void;
  begin: (checkout: PreparedCheckout) => void;
} | null>(null);

export function useOrderConfirmation() {
  const context = useContext(OrderContext);
  if (!context) throw new Error("Order confirmation requires its storefront provider.");
  return context;
}

function whatsappLink(value: string) {
  const url = new URL(value);
  if (url.origin !== "https://wa.me" || !/^\/\d+$/.test(url.pathname)) throw new Error("Invalid WhatsApp link");
  return url;
}

export function OrderConfirmationProvider({ children }: { children: ReactNode }) {
  const { dispatch, hydrated } = useCart();
  const { websiteShare } = getDictionary(useLocale());
  const [order, setOrder] = useState<LocalOrder>();
  const [draft, setDraft] = useState<Draft>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"copied" | "manual">();
  const active = useRef<LocalOrder>(undefined);
  const persisted = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || active.current) return;
      const pending = readLocalOrders().findLast((entry) => entry.status === "pending");
      try {
        if (!pending) {
          sessionStorage.removeItem(ORDER_DRAFT_KEY);
          return;
        }
        const stored = JSON.parse(sessionStorage.getItem(ORDER_DRAFT_KEY) ?? "null");
        if (stored?.id === pending.id && typeof stored.message === "string" && typeof stored.url === "string") {
          whatsappLink(stored.url);
          setDraft(stored);
        }
      } catch {
        // Confirmation still works without the original WhatsApp draft.
      }
      if (!pending) return;
      active.current = pending;
      persisted.current = true;
      setOrder(pending);
      setOpen(true);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, [open]);

  function begin(checkout: PreparedCheckout) {
    if (active.current?.status === "pending") {
      setOpen(true);
      return;
    }
    const history = readLocalOrders();
    const existing = history.findLast((entry) => entry.status === "pending");
    if (existing) {
      active.current = existing;
      persisted.current = true;
      setOrder(existing);
      setDraft(undefined);
      setOpen(true);
      return;
    }
    const id = crypto.randomUUID();
    const orderReference = `SC-${id.replaceAll("-", "").slice(0, 12).toUpperCase()}`;
    const url = whatsappLink(checkout.whatsappUrl);
    const label = checkout.language === "te" ? "ఆర్డర్ సూచన" : "Order reference";
    const message = `${label}: ${orderReference}\n\n${checkout.message}`;
    url.searchParams.set("text", message);
    const now = new Date().toISOString();
    const pending: LocalOrder = {
      id, orderReference, createdAt: now, updatedAt: now, status: "pending", currency: "INR",
      subtotal: checkout.pricing.finalSubtotal, deliveryCharge: checkout.delivery.deliveryCharge,
      ...(checkout.giftPacking?.packCount && { giftPacking: checkout.giftPacking }),
      pricing: getOrderPriceBreakdown(checkout),
      items: checkout.lineDetails.map((line) => ({
        productId: line.productId, variantId: line.variantId, productName: line.productName,
        variantName: line.variantName, sku: line.sku, thumbnailUrl: line.thumbnailUrl,
        quantity: line.quantity, unitPrice: line.effectiveUnitPrice, originalUnitPrice: line.originalUnitPrice,
        ...(line.giftPackQuantity && { giftPackQuantity: line.giftPackQuantity }),
        sellingUnitPrice: line.sellingUnitPrice, lineTotal: line.lineTotal,
      })),
    };
    const messageDraft = { id, url: url.toString(), message };
    setError("");
    setCopied(undefined);
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify([...history, pending]));
      persisted.current = true;
    } catch {
      persisted.current = false;
      setError("This browser couldn’t save the confirmation. Confirm before closing or refreshing this page.");
    }
    try {
      sessionStorage.setItem(ORDER_DRAFT_KEY, JSON.stringify(messageDraft));
    } catch {
      // The draft is still available until the current page is closed.
    }
    active.current = pending;
    setOrder(pending);
    setDraft(messageDraft);
    setOpen(true);
    window.open(messageDraft.url, "_blank", "noopener,noreferrer");
  }

  function resolve(status: "sent" | "cancelled") {
    const current = active.current;
    if (!hydrated || current?.status !== "pending") return;
    const history = readLocalOrders();
    const existing = history.find((entry) => entry.id === current.id);
    const resolved: LocalOrder = existing && existing.status !== "pending" ? existing : {
      ...current, status, updatedAt: new Date().toISOString(),
    };
    if (persisted.current && !existing) {
      setError("We couldn’t read this confirmation. Try again before closing this page.");
      return;
    }
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify([...history.filter((entry) => entry.id !== resolved.id), resolved]));
    } catch {
      if (persisted.current) {
        setError("We couldn’t save your confirmation. Please try again.");
        return;
      }
    }
    active.current = resolved;
    if (resolved.status === "sent") dispatch({ type: "APPLY_SENT_ORDER", order: resolved });
    try {
      sessionStorage.removeItem(ORDER_DRAFT_KEY);
      if (resolved.status === "sent") sessionStorage.removeItem(CHECKOUT_CONTACT_KEY);
    } catch {
      // The browser may deny storage access.
    }
    setOrder(resolved);
    setDraft(undefined);
    setError("");
    if (resolved.status === "cancelled") setOpen(false);
  }

  const pending = order?.status === "pending";
  return <OrderContext.Provider value={{ pending, resume: () => setOpen(true), begin }}>
    {pending && !open && <div className="flex justify-center border-b border-border bg-card px-3 py-1">
      <Button type="button" variant="ghost" onClick={() => setOpen(true)}
        className="normal-case tracking-normal text-success-text">Confirm WhatsApp order</Button>
    </div>}
    {children}
    {open && order && <dialog ref={dialog} aria-labelledby="order-confirmation-title"
      onCancel={(event) => { event.preventDefault(); setOpen(false); }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-xl border border-border bg-card p-4 text-foreground backdrop:bg-overlay/40 sm:p-6">
      <header className="mb-2 flex items-center justify-between gap-2">
        <h2 id="order-confirmation-title" className="text-lg font-semibold">{pending ? "Did you send your order?" : "Order message sent!"}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Close confirmation" onClick={() => setOpen(false)}>
          <X aria-hidden="true" />
        </Button>
      </header>
      {pending ? <>
        <p className="text-sm text-muted-foreground">Please confirm whether you sent your order message on WhatsApp.</p>
        <dl className="my-4 grid grid-cols-2 gap-2 rounded-md bg-muted p-3 text-sm">
          <dt>Order reference</dt><dd className="text-right font-semibold">{order.orderReference}</dd>
          <dt>Items</dt><dd className="text-right">{order.items.reduce((sum, item) => sum + item.quantity, 0)}</dd>
          <dt>Subtotal</dt><dd className="text-right font-semibold">₹{order.subtotal}</dd>
        </dl>
        <div className="grid gap-2">
          {error && <InlineError>{error}</InlineError>}
          <Button type="button" variant="whatsapp" disabled={!hydrated} onClick={() => resolve("sent")}>Yes, order sent</Button>
          <Button type="button" variant="outline" disabled={!hydrated} onClick={() => resolve("cancelled")}>No, I cancelled the order</Button>
          <p className="text-xs text-muted-foreground">This records your choice here. A message already sent to the store stays in WhatsApp.</p>
          {draft && <div className="flex flex-wrap items-center justify-between gap-x-3">
            <a href={draft.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center text-sm font-medium text-success-text underline">Open WhatsApp again</a>
            <Button type="button" variant="ghost" className="px-2 normal-case tracking-normal" onClick={async () => {
              try { await navigator.clipboard.writeText(draft.message); setCopied("copied"); }
              catch { setCopied("manual"); }
            }}>Copy order message</Button>
          </div>}
          {copied === "copied" && <p role="status" className="text-sm">Order message copied.</p>}
          {copied === "manual" && draft && <label className="text-sm">Select and copy your order message
            <textarea readOnly value={draft.message} rows={4} onFocus={(event) => event.currentTarget.select()}
              className="mt-1 block w-full rounded-md border border-border p-2" />
          </label>}
        </div>
      </> : <>
        <p className="text-sm text-muted-foreground">The store will contact you on WhatsApp to confirm your order.</p>
        {order.status === "sent" && <section className="mt-4 space-y-2 border-t border-border pt-4">
          <h3 className="font-semibold">{websiteShare.friendsHeading}</h3>
          <p className="text-sm text-muted-foreground">{websiteShare.friendsDescription}</p>
          <WebsiteShareButton source="confirmed" />
        </section>}
        <Button type="button" className="mt-4" onClick={() => setOpen(false)}>Done</Button>
      </>}
    </dialog>}
  </OrderContext.Provider>;
}
