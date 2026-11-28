"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { applyShopFilters, countShopFilters, selectedShopFilterGroups, shopFilterGroups, type ShopFilterGroup, type ShopFilters } from "../shop-filters";
import { ShopFilterOptions, type ShopFilterCategory } from "./shop-filter-controls";

const sheetEntry = "slcShopFilterSheet";
const desktopQuery = "(min-width: 64rem)";

export function ShopFilterSheet({ applied, categories, onApply }: {
  applied: ShopFilters;
  categories: ShopFilterCategory[];
  onApply: (filters: ShopFilters, replace: boolean) => void;
}) {
  const { shopFilters: copy } = getDictionary(useLocale());
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dragStart = useRef<number>(null);
  const previousOverflow = useRef<string>(null);
  const [draft, setDraft] = useState(applied);
  const [section, setSection] = useState<ShopFilterGroup>("sort");
  const count = countShopFilters(applied);
  const draftCount = countShopFilters(draft);
  const selectedGroups = selectedShopFilterGroups(draft);

  function open(pushEntry: boolean) {
    const element = dialog.current;
    if (!element || element.open || previousOverflow.current !== null) return;
    setDraft(applied);
    setSection("sort");
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    if (pushEntry) window.history.pushState({ [sheetEntry]: true }, "");
  }

  function dismiss() {
    const element = dialog.current;
    if (!element?.open) return;
    element.close();
    if (window.history.state?.[sheetEntry]) window.history.back();
  }

  function applyDraft() {
    if (applyShopFilters("", draft) === applyShopFilters("", applied)) {
      dismiss();
      return;
    }
    const replace = Boolean(window.history.state?.[sheetEntry]);
    // Use the sheet's history slot for the applied URL so Back returns to the previous results.
    if (replace) window.history.replaceState({}, "");
    dialog.current?.close();
    onApply(draft, replace);
  }

  function restoreScroll() {
    if (previousOverflow.current === null) return;
    document.body.style.overflow = previousOverflow.current;
    previousOverflow.current = null;
  }

  useEffect(() => restoreScroll, []);

  const onPop = useEffectEvent((event: PopStateEvent) => {
    if (event.state?.[sheetEntry] && !window.matchMedia(desktopQuery).matches) {
      open(false);
    } else {
      dialog.current?.close();
    }
  });

  useEffect(() => {
    const desktop = window.matchMedia(desktopQuery);
    const onHistoryChange = (event: PopStateEvent) => onPop(event);
    const onResize = (event: MediaQueryListEvent) => { if (event.matches) dismiss(); };
    // Handle dismissal before the router restores the destination entry.
    window.addEventListener("popstate", onHistoryChange, true);
    desktop.addEventListener("change", onResize);
    return () => {
      window.removeEventListener("popstate", onHistoryChange, true);
      desktop.removeEventListener("change", onResize);
    };
  }, []);

  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => open(true)}
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary lg:hidden ${count
        ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover"
        : "border-border bg-card text-foreground hover:bg-muted"}`}>
      <SlidersHorizontal aria-hidden="true" className="size-4" />
      {count ? copy.active.replace("{count}", String(count)) : copy.title}
    </button>
    <dialog ref={dialog} aria-labelledby={id} onCancel={(event) => { event.preventDefault(); dismiss(); }}
      onClose={() => { restoreScroll(); if (trigger.current?.offsetWidth) trigger.current.focus({ preventScroll: true }); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientY < box.top || event.clientX < box.left || event.clientX > box.right) dismiss();
      }}
      className="shop-filter-sheet fixed inset-x-0 top-auto bottom-0 m-0 max-h-[88dvh] w-full max-w-none overflow-hidden rounded-t-[20px] bg-card text-foreground backdrop:bg-overlay/35">
      <div className="flex h-[88dvh] flex-col">
        <header className="shrink-0 border-b border-border px-4 pb-1">
          <div aria-hidden="true" className="grid h-7 touch-none place-items-center"
            onPointerDown={(event) => {
              dragStart.current = event.clientY;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerCancel={() => { dragStart.current = null; }}
            onPointerUp={(event) => {
              if (dragStart.current !== null && event.clientY - dragStart.current > 64) dismiss();
              dragStart.current = null;
            }}>
            <span className="h-1 w-8 rounded-full bg-border" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <h2 id={id} className="text-lg font-semibold">{copy.title}</h2>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setDraft({})} disabled={!draftCount}
                className="min-h-11 rounded-md px-2 text-sm font-medium text-primary hover:bg-muted disabled:text-muted-foreground">
                {copy.clear}
              </button>
              <button type="button" aria-label={copy.close} onClick={() => dismiss()}
                className="grid size-11 shrink-0 place-items-center rounded-md text-primary hover:bg-muted">
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
          </div>
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-[34%_minmax(0,1fr)]">
          <div role="group" aria-label={copy.filterGroups} className="min-w-0 overflow-y-auto overscroll-contain bg-background py-2">
            <span id={`${id}-selected`} className="sr-only">{copy.hasSelection}</span>
            {shopFilterGroups.map((group) => (
              <button key={group} type="button" aria-pressed={section === group} aria-controls={`${id}-options`}
                aria-describedby={selectedGroups[group] ? `${id}-selected` : undefined}
                className="flex min-h-12 w-full items-center justify-between gap-1 border-s-[3px] border-transparent px-2 py-1 text-start text-sm wrap-anywhere hover:bg-muted focus-visible:outline-offset-[-3px] aria-pressed:border-primary aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-primary sm:px-3"
                onClick={() => setSection(group)}>
                <span className="min-w-0">{copy.sections[group]}</span>
                {selectedGroups[group] && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary" />}
              </button>
            ))}
          </div>
          <div key={section} id={`${id}-options`} className="min-w-0 overflow-y-auto overscroll-contain bg-card px-2 sm:px-3">
            <ShopFilterOptions group={section} filters={draft} categories={categories} onChange={setDraft} inSheet />
          </div>
        </div>
        <footer className="shrink-0 border-t border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={applyDraft} aria-label={copy.apply}
            aria-describedby={draftCount ? `${id}-count` : undefined}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
            {copy.apply}
            {draftCount > 0 && <span aria-hidden="true" className="rounded-full bg-primary-foreground/20 px-2 text-xs tabular-nums">{draftCount}</span>}
          </button>
          <span id={`${id}-count`} className="sr-only">{copy.selectedCount.replace("{count}", String(draftCount))}</span>
        </footer>
      </div>
    </dialog>
  </>;
}
