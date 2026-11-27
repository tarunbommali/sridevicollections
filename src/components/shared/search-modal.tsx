"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { getDictionary, useLocale } from "./language-switcher";

export function SearchModal() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { shopping } = getDictionary(useLocale());

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    setOpen(false);
    router.push(
      trimmed ? `/shop?search=${encodeURIComponent(trimmed)}` : "/shop",
    );
  }

  return (
    <>
      <form role="search" onSubmit={handleSubmit} className="flex min-w-0 flex-1 rounded-full border border-border bg-background focus-within:border-primary md:hidden">
        <input type="search" aria-label={shopping.search} placeholder={shopping.search}
          value={query} onChange={(event) => setQuery(event.target.value)}
          className="min-w-0 flex-1 rounded-l-full bg-transparent pl-2.5 text-base outline-none" />
        <button type="submit" aria-label={shopping.search} className="grid size-11 shrink-0 place-items-center rounded-full text-primary">
          <Search className="size-4" aria-hidden="true" />
        </button>
      </form>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search products"
        className="hidden size-11 items-center justify-center border border-border bg-white text-foreground transition-colors hover:border-primary hover:text-primary md:inline-flex"
      >
        <Search className="size-4" />
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Search shop"
              className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-24"
              onClick={() => setOpen(false)}
            >
              <div
                className="w-full max-w-[500px] border border-border bg-card p-6 shadow-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-3 flex items-center justify-between">
                  <p className="type-label font-medium text-muted-foreground">
                    Search catalogue
                  </p>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close search"
                    className="inline-flex size-9 items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="flex gap-2">
                  <input
                    ref={inputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search"
                    className="min-h-11 flex-1 border border-border bg-white px-3 text-sm outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center justify-center bg-primary px-5 text-sm font-medium text-primary-foreground"
                  >
                    Search
                  </button>
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
