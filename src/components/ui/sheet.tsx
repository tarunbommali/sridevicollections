"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: "right" | "bottom" | "responsive";
  labelledBy?: string;
  describedBy?: string;
  closeLabel?: string;
  onAfterClose?: () => void;
  children: ReactNode;
}

const bottom = "fixed inset-x-0 top-auto bottom-0 m-0 max-h-[88dvh] w-full max-w-none overflow-hidden rounded-t-2xl border-t border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-overlay/35";

export function Sheet({
  open, onOpenChange, side = "right", labelledBy, describedBy,
  closeLabel = "Close navigation menu", onAfterClose, children,
}: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousOverflow = useRef<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (previousOverflow.current === null) {
        previousOverflow.current = document.body.style.overflow;
        document.body.style.overflow = "hidden";
      }
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
    } else {
      const wasOpen = dialog.open;
      if (wasOpen) {
        if (typeof dialog.close === "function") {
          dialog.close();
        } else {
          dialog.removeAttribute("open");
        }
      }
      if (previousOverflow.current !== null) {
        document.body.style.overflow = previousOverflow.current;
        previousOverflow.current = null;
      }
      if (wasOpen) onAfterClose?.();
    }
  }, [open, onAfterClose]);

  useEffect(() => {
    return () => {
      if (previousOverflow.current !== null) {
        document.body.style.overflow = previousOverflow.current;
        previousOverflow.current = null;
      }
    };
  }, []);

  if (!open) {
    return (
      <dialog
        ref={dialogRef}
        aria-hidden="true"
        className="hidden"
      />
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClose={() => onOpenChange(false)}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onOpenChange(false);
        }
      }}
      className={
        side === "responsive"
          ? `${bottom} md:inset-0 md:m-auto md:w-[min(32rem,calc(100%_-_2rem))] md:rounded-xl md:border`
          : side === "bottom" ? bottom
          : "fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-[min(22rem,90vw)] max-w-none overflow-hidden border-l border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-overlay/35"
      }
    >
      <div className={side === "responsive" ? "relative flex max-h-[88dvh] flex-col" : "relative flex h-full flex-col"}>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label={closeLabel}
          className="absolute top-3 right-3 grid size-10 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
        {children}
      </div>
    </dialog>
  );
}

export function SheetContent({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto p-4", className)}>
      {children}
    </div>
  );
}

export function SheetHeader({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`border-b border-border pb-3 pr-10 ${className}`}>
      {children}
    </div>
  );
}

export function SheetTitle({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <h2 className={`text-base font-bold text-foreground ${className}`}>
      {children}
    </h2>
  );
}
