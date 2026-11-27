"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export const inventoryInputClass = "min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary";

export function InventoryDialog({ title, onClose, busy, children }: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="inventory-dialog-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-4 text-card-foreground backdrop:bg-overlay/40 sm:p-5">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 id="inventory-dialog-title" className="text-lg font-semibold">{title}</h2>
        <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-md"
          aria-label="Close dialog" disabled={busy} onClick={onClose}><X aria-hidden="true" /></Button>
      </header>
      {children}
    </dialog>
  );
}
