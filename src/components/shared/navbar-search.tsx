"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, ImageIcon, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { getDictionary, useLocale } from "./language-switcher";
import { categoryHref } from "@/features/storefront/paths";
import { CatalogueImage } from "@/features/storefront/components/catalogue-image";
import type { PublicSearchSuggestions } from "@/features/storefront/service";

function SuggestionThumbnail({ src }: { src: string | null }) {
  return <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary text-primary">
    <ImageIcon aria-hidden="true" className="size-5" />
    {src && <CatalogueImage key={src} src={src} alt="" className="absolute inset-0 size-full bg-card object-cover" />}
  </span>;
}

export function NavbarSearch({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState(false);
  const [matches, setMatches] = useState<{ term: string; data: PublicSearchSuggestions | null }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const locale = useLocale();
  const { shopping, searchSuggestions: copy } = getDictionary(locale);
  const term = query.trim();
  const location = term ? `/shop?search=${encodeURIComponent(term)}` : "/shop";

  useEffect(() => {
    if (!active || !term) return;
    const controller = new AbortController();
    const debounce = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ search: term });
        const response = await fetch(`/api/v1/search-suggestions?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Suggestions unavailable");
        const result = await response.json();
        if (!controller.signal.aborted) setMatches({ term, data: result.success ? result.data : null });
      } catch {
        if (!controller.signal.aborted) setMatches({ term, data: null });
      }
    }, 300);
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
    router.push(location);
  }

  function changeQuery(value: string) {
    if (value.trim() !== term) setMatches(undefined);
    setQuery(value);
  }

  function categoryName(category: { slug: string; name: string }) {
    const names: Record<string, string> = shopping.categoryNames;
    return Object.hasOwn(names, category.slug) ? names[category.slug] : category.name;
  }

  const current = matches?.term === term ? matches : undefined;
  const products = current?.data?.items ?? [];
  const collections = current?.data?.collections ?? [];
  const status = !term ? copy.prompt : !current ? copy.loading : !current.data ? copy.unavailable :
    !products.length && !collections.length ? copy.empty : "";
  return <>
    <button type="button" aria-label={shopping.search} aria-haspopup="dialog"
      className="grid size-11 shrink-0 place-items-center rounded-md text-primary focus-visible:outline-2 focus-visible:outline-primary md:hover:text-primary-hover"
      onClick={() => {
        setMatches(undefined);
        setActive(true);
        dialog.current?.showModal();
        input.current?.focus();
      }}>
      <Search aria-hidden="true" className="size-[22px] md:size-4" />
    </button>
    <dialog ref={dialog} aria-label={shopping.search} onClose={() => setActive(false)}
      className="fixed inset-x-0 top-0 m-0 max-h-dvh w-full max-w-none overflow-y-auto border-b border-border bg-card px-4 py-3 text-foreground backdrop:bg-overlay/30 md:top-24 md:mx-auto md:max-h-[calc(100dvh-7rem)] md:w-[calc(100%-2rem)] md:max-w-lg md:rounded-xl md:border md:shadow-lg">
      <form role="search" onSubmit={submit}>
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 items-center rounded-[10px] border border-border bg-background focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary">
            <button type="submit" aria-label={shopping.search}
              className="grid size-11 shrink-0 place-items-center rounded-l-[10px] text-primary focus-visible:outline-2 focus-visible:outline-primary">
              <Search aria-hidden="true" className="size-[22px]" />
            </button>
            <input ref={input} type="search" aria-label={shopping.search} placeholder={`${shopping.search}...`}
              value={query} maxLength={120} enterKeyHint="search" autoComplete="off"
              onChange={(event) => changeQuery(event.target.value)}
              className="h-11 min-w-0 flex-1 bg-transparent pr-3 text-base outline-none focus-visible:outline-none! [&::-webkit-search-cancel-button]:appearance-none" />
            {query && <button type="button" aria-label={copy.clear}
              onClick={() => { changeQuery(""); input.current?.focus(); }}
              className="grid size-11 shrink-0 place-items-center rounded-r-[10px] text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary">
              <X aria-hidden="true" className="size-[18px]" />
            </button>}
          </div>
          <button type="button" aria-label={copy.close} onClick={close}
            className="grid size-11 shrink-0 place-items-center rounded-md text-primary focus-visible:outline-2 focus-visible:outline-primary">
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <div className="mt-3 space-y-3">
          <p role="status" className={status ? "px-1 py-1 text-sm text-muted-foreground" : "sr-only"}>
            {status || copy.count.replace("{count}", String(products.length + collections.length))}
          </p>
          {products.length > 0 && <div>
            <p className="px-1 text-sm text-muted-foreground">{copy.products}</p>
            <ul aria-label={copy.products} className="divide-y divide-border">
              {products.map((item) => <li key={item.id}>
                <Link href={`/products/${encodeURIComponent(item.slug)}`} prefetch={false} onClick={close}
                  className="flex min-h-11 items-center gap-3 rounded-md px-1 py-2 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:outline-primary">
                  <SuggestionThumbnail src={item.thumbnailUrl} />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="block font-semibold">{item.name}</span>
                    <span className="block text-primary">{copy.inCollection.replace("{name}", () => categoryName(item.category))}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>)}
            </ul>
          </div>}
          {collections.length > 0 && <div>
            <p className="px-1 text-sm text-muted-foreground">{copy.collections}</p>
            <ul aria-label={copy.collections} className="divide-y divide-border">
              {collections.map((collection) => <li key={collection.id}>
                <Link href={categoryHref(collection.slug)} prefetch={false} onClick={close}
                  className="flex min-h-11 items-center gap-3 rounded-md px-1 py-2 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:outline-primary">
                  <SuggestionThumbnail src={collection.thumbnailUrl} />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="block font-semibold">{categoryName(collection)}</span>
                    <span className="block text-muted-foreground">{copy.explore}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>)}
            </ul>
          </div>}
          {term && <Link href={location} prefetch={false} onClick={close}
            className="flex min-h-11 items-center justify-center rounded-md px-2 text-center text-sm font-semibold wrap-anywhere text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">
            {copy.all.replace("{query}", () => term)}
          </Link>}
        </div>
      </form>
    </dialog>
  </>;
}
