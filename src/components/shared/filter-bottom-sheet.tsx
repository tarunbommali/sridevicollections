"use client";

import { useEffect, useEffectEvent, useId, useRef, type ReactNode } from "react";
import { Check, SlidersHorizontal, X } from "lucide-react";

const sheetEntry = "slcFilterSheet";

export interface FilterBottomSheetSection<K extends string = string> {
  id: K;
  label: string;
  hasSelection: boolean;
}

export interface FilterOptionItem {
  value: string;
  label: string;
}

export function FilterOptionList({
  options,
  selectedValue,
  onSelect,
}: {
  options: ReadonlyArray<FilterOptionItem>;
  selectedValue: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="divide-y divide-border">
      {options.map((option) => {
        const selected = option.value === selectedValue;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(option.value)}
            className="flex min-h-11 w-full items-center justify-between gap-2 px-2 py-2 text-start text-sm hover:bg-muted aria-pressed:font-semibold aria-pressed:text-primary"
          >
            <span className="min-w-0 wrap-anywhere">{option.label}</span>
            {selected ? <Check aria-hidden="true" className="size-4 shrink-0 text-primary" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function FilterChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${label} filter`}
      className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span>{label}</span>
      <X aria-hidden="true" className="size-3.5 shrink-0" />
    </button>
  );
}

interface FilterBottomSheetProps<K extends string> {
  title?: string;
  triggerLabel: string;
  clearLabel?: string;
  closeLabel?: string;
  applyLabel?: string;
  filterGroupsLabel?: string;
  hasSelectionLabel?: string;
  selectedCountLabel?: string;
  activeCount: number;
  draftCount: number;
  sections: ReadonlyArray<FilterBottomSheetSection<K>>;
  activeSection: K;
  onSectionChange: (section: K) => void;
  onOpen: () => void;
  onClear: () => void;
  onApply: (replace: boolean) => void;
  hasChanges: () => boolean;
  triggerClassName?: string;
  desktopBreakpointQuery?: string;
  children: ReactNode;
}

export function FilterBottomSheet<K extends string>({
  title = "Filters",
  triggerLabel,
  clearLabel = "Clear all",
  closeLabel = "Close filters",
  applyLabel = "Apply filters",
  filterGroupsLabel = "Filter groups",
  hasSelectionLabel = "Has selection",
  selectedCountLabel,
  activeCount,
  draftCount,
  sections,
  activeSection,
  onSectionChange,
  onOpen,
  onClear,
  onApply,
  hasChanges,
  triggerClassName = "lg:hidden",
  desktopBreakpointQuery = "(min-width: 64rem)",
  children,
}: FilterBottomSheetProps<K>) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dragStart = useRef<number>(null);
  const previousOverflow = useRef<string>(null);

  function open(pushEntry: boolean) {
    const element = dialog.current;
    if (!element || element.open || previousOverflow.current !== null) return;
    onOpen();
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    if (pushEntry) window.history.pushState({ [sheetEntry]: true }, "");
  }

  function dismiss() {
    const element = dialog.current;
    if (!element?.open) return;
    if (typeof element.close === "function") element.close();
    else element.removeAttribute("open");
    restoreScroll();
    if (window.history.state?.[sheetEntry]) window.history.back();
  }

  function applyDraft() {
    if (!hasChanges()) {
      dismiss();
      return;
    }
    const replace = Boolean(window.history.state?.[sheetEntry]);
    if (replace) window.history.replaceState({}, "");
    if (typeof dialog.current?.close === "function") dialog.current.close();
    else dialog.current?.removeAttribute("open");
    restoreScroll();
    onApply(replace);
  }

  function restoreScroll() {
    if (previousOverflow.current === null) return;
    document.body.style.overflow = previousOverflow.current;
    previousOverflow.current = null;
  }

  useEffect(() => restoreScroll, []);

  const onPop = useEffectEvent((event: PopStateEvent) => {
    const isDesktop = typeof window.matchMedia === "function" && window.matchMedia(desktopBreakpointQuery).matches;
    if (event.state?.[sheetEntry] && !isDesktop) {
      open(false);
    } else if (typeof dialog.current?.close === "function") {
      dialog.current.close();
    } else {
      dialog.current?.removeAttribute("open");
    }
  });

  const onResize = useEffectEvent((event: MediaQueryListEvent) => {
    if (event.matches) dismiss();
  });

  useEffect(() => {
    const desktop = typeof window.matchMedia === "function" ? window.matchMedia(desktopBreakpointQuery) : null;
    const onHistoryChange = (event: PopStateEvent) => onPop(event);
    const onDesktopChange = (event: MediaQueryListEvent) => onResize(event);
    window.addEventListener("popstate", onHistoryChange, true);
    desktop?.addEventListener("change", onDesktopChange);
    return () => {
      window.removeEventListener("popstate", onHistoryChange, true);
      desktop?.removeEventListener("change", onDesktopChange);
    };
  }, [desktopBreakpointQuery]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        onClick={() => open(true)}
        className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${triggerClassName} ${
          activeCount
            ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover"
            : "border-border bg-card text-foreground hover:bg-muted"
        }`}
      >
        <SlidersHorizontal aria-hidden="true" className="size-4" />
        <span>{triggerLabel}</span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={id}
        onCancel={(event) => {
          event.preventDefault();
          dismiss();
        }}
        onClose={() => {
          restoreScroll();
          if (trigger.current?.offsetWidth) trigger.current.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const box = event.currentTarget.getBoundingClientRect();
          if (event.clientY < box.top || event.clientX < box.left || event.clientX > box.right) dismiss();
        }}
        className="shop-filter-sheet fixed inset-x-0 top-auto bottom-0 m-0 max-h-[88dvh] w-full max-w-none overflow-hidden rounded-t-[20px] bg-card text-foreground backdrop:bg-overlay/35"
      >
        <div className="flex h-[88dvh] flex-col">
          <header className="shrink-0 border-b border-border px-4 pb-1">
            <div
              aria-hidden="true"
              className="grid h-7 touch-none place-items-center"
              onPointerDown={(event) => {
                dragStart.current = event.clientY;
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerCancel={() => {
                dragStart.current = null;
              }}
              onPointerUp={(event) => {
                if (dragStart.current !== null && event.clientY - dragStart.current > 64) dismiss();
                dragStart.current = null;
              }}
            >
              <span className="h-1 w-8 rounded-full bg-border" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <h2 id={id} className="text-lg font-semibold">
                {title}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onClear}
                  disabled={!draftCount}
                  className="min-h-11 rounded-md px-2 text-sm font-medium text-primary hover:bg-muted disabled:text-muted-foreground"
                >
                  {clearLabel}
                </button>
                <button
                  type="button"
                  aria-label={closeLabel}
                  onClick={() => dismiss()}
                  className="grid size-11 shrink-0 place-items-center rounded-md text-primary hover:bg-muted"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </div>
            </div>
          </header>

          <div className="grid min-h-0 flex-1 grid-cols-[34%_minmax(0,1fr)]">
            <div role="group" aria-label={filterGroupsLabel} className="min-w-0 overflow-y-auto overscroll-contain bg-background py-2">
              <span id={`${id}-selected`} className="sr-only">
                {hasSelectionLabel}
              </span>
              {sections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  aria-pressed={activeSection === section.id}
                  aria-controls={`${id}-options`}
                  aria-describedby={section.hasSelection ? `${id}-selected` : undefined}
                  className="flex min-h-12 w-full items-center justify-between gap-1 border-s-[3px] border-transparent px-2 py-1 text-start text-sm wrap-anywhere hover:bg-muted focus-visible:outline-offset-[-3px] aria-pressed:border-primary aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-primary sm:px-3"
                  onClick={() => onSectionChange(section.id)}
                >
                  <span className="min-w-0">{section.label}</span>
                  {section.hasSelection && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary" />}
                </button>
              ))}
            </div>
            <div key={activeSection} id={`${id}-options`} className="min-w-0 overflow-y-auto overscroll-contain bg-card px-2 sm:px-3">
              {children}
            </div>
          </div>

          <footer className="shrink-0 border-t border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={applyDraft}
              aria-label={applyLabel}
              aria-describedby={draftCount && selectedCountLabel ? `${id}-count` : undefined}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              {applyLabel}
              {draftCount > 0 && (
                <span aria-hidden="true" className="rounded-full bg-primary-foreground/20 px-2 text-xs tabular-nums">
                  {draftCount}
                </span>
              )}
            </button>
            {selectedCountLabel ? (
              <span id={`${id}-count`} className="sr-only">
                {selectedCountLabel}
              </span>
            ) : null}
          </footer>
        </div>
      </dialog>
    </>
  );
}
