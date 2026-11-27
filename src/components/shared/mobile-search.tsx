"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { getDictionary, useLocale } from "./language-switcher";

type Suggestion = { id: string; name: string; slug: string };

export function MobileSearch({ initialQuery }: { initialQuery?: string }) {
  const inline = initialQuery !== undefined;
  const [query, setQuery] = useState(initialQuery ?? "");
  const [active, setActive] = useState(false);
  const [matches, setMatches] = useState<{ term: string; items: Suggestion[] }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const locale = useLocale();
  const { shopping } = getDictionary(locale);
  const term = query.trim();
  const te = locale === "te";
  const closeLabel = te ? "శోధన మూసివేయండి" : "Close search";
  const clearLabel = te ? "శోధనను తొలగించండి" : "Clear search";
  const suggestionsLabel = te ? "ఉత్పత్తి సూచనలు" : "Product suggestions";

  useEffect(() => {
    if (inline) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeAtDesktop = () => { if (desktop.matches && dialog.current?.open) dialog.current.close(); };
    desktop.addEventListener("change", closeAtDesktop);
    return () => desktop.removeEventListener("change", closeAtDesktop);
  }, [inline]);

  useEffect(() => {
    if (!active || term.length < 2) return;
    const controller = new AbortController();
    const debounce = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ search: term });
        const response = await fetch(`/api/v1/search-suggestions?${params}`, { signal: controller.signal });
        if (!response.ok) return;
        const result = await response.json();
        if (result.success && !controller.signal.aborted) setMatches({ term, items: result.data.items });
      } catch {
        // Search submission remains available when suggestions cannot load.
      }
    }, 250);
    return () => {
      window.clearTimeout(debounce);
      controller.abort();
    };
  }, [active, term]);

  function close() {
    setActive(false);
    dialog.current?.close();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    close();
    input.current?.blur();
    router.push(term ? `/shop?search=${encodeURIComponent(term)}` : "/shop");
  }

  const suggestions = active && term.length >= 2 && matches?.term === term ? matches.items : [];
  const search = (
    <form role="search" onSubmit={submit} className="relative min-w-0 flex-1"
      onFocus={() => setActive(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setActive(false); }}
      onKeyDown={(event) => {
        if (inline && event.key === "Escape") {
          setActive(false);
          input.current?.blur();
        }
      }}>
      <div className="flex items-center rounded-[10px] border border-border bg-background focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary">
        <button type="submit" aria-label={shopping.search}
          className="grid size-11 shrink-0 place-items-center rounded-l-[10px] text-primary focus-visible:outline-2 focus-visible:outline-primary">
          <Search aria-hidden="true" className="size-[22px]" />
        </button>
        <input ref={input} type="search" aria-label={shopping.search} placeholder={`${shopping.search}...`}
          value={query} maxLength={120} enterKeyHint="search" autoComplete="off"
          onChange={(event) => { setQuery(event.target.value); setActive(true); }}
          className="h-11 min-w-0 flex-1 bg-transparent pr-3 text-base outline-none focus-visible:outline-none! [&::-webkit-search-cancel-button]:appearance-none" />
        {query && <button type="button" aria-label={clearLabel}
          onClick={() => { setQuery(""); input.current?.focus(); }}
          className="grid size-11 shrink-0 place-items-center rounded-r-[10px] text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary">
          <X aria-hidden="true" className="size-[18px]" />
        </button>}
      </div>
      {suggestions.length > 0 && <ul aria-label={suggestionsLabel}
        className={`z-10 mt-1 divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card ${inline ? "absolute inset-x-0" : ""}`}>
        {suggestions.map((item) => <li key={item.id}>
          <Link href={`/products/${encodeURIComponent(item.slug)}`} onClick={close}
            className="flex min-h-11 items-center px-3 py-2 text-sm wrap-anywhere hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
            {item.name}
          </Link>
        </li>)}
      </ul>}
    </form>
  );

  if (inline) return <div className="px-4 pb-3 md:hidden">{search}</div>;

  return <>
    <button type="button" aria-label={shopping.search} aria-haspopup="dialog"
      className="grid size-11 shrink-0 place-items-center rounded-md text-primary focus-visible:outline-2 focus-visible:outline-primary md:hidden"
      onClick={() => { dialog.current?.showModal(); input.current?.focus(); }}>
      <Search aria-hidden="true" className="size-[22px]" />
    </button>
    <dialog ref={dialog} aria-label={shopping.search} onClose={() => setActive(false)}
      className="fixed inset-x-0 top-0 m-0 max-h-dvh w-full max-w-none border-b border-border bg-card px-4 py-3 text-foreground backdrop:bg-overlay/35 md:hidden">
      <div className="flex items-start gap-2">
        {search}
        <button type="button" aria-label={closeLabel} onClick={close}
          className="grid size-11 shrink-0 place-items-center rounded-md text-primary focus-visible:outline-2 focus-visible:outline-primary">
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
    </dialog>
  </>;
}
