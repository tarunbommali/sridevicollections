"use client";

import { cloneElement, useId, useState, type MouseEventHandler, type ReactElement } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildWhatsAppUrl } from "@/features/whatsapp/message";
import { getDictionary, useLocale } from "./language-switcher";

export type SharePayload = Required<Pick<ShareData, "title" | "text" | "url">>;

export function ShareControl({ label, getData, children }: {
  label: string;
  getData: () => SharePayload;
  children: ReactElement<{ onClick?: MouseEventHandler }>;
}) {
  const { websiteShare: copy } = getDictionary(useLocale());
  const id = useId();
  const dialogId = `${id}-dialog`;
  const titleId = `${id}-title`;
  const [feedback, setFeedback] = useState<"copied" | "manual">();
  const [manualText, setManualText] = useState("");

  function getDialog() {
    const element = document.getElementById(dialogId);
    return element instanceof HTMLDialogElement ? element : null;
  }

  function message() {
    const { text, url } = getData();
    return `${text}\n\n${url}`;
  }

  function openFallback() {
    setFeedback(undefined);
    getDialog()?.showModal();
  }

  async function share() {
    if (typeof navigator.share !== "function") {
      openFallback();
      return;
    }
    try {
      await navigator.share(getData());
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) openFallback();
    }
  }

  async function copyMessage() {
    const text = message();
    setFeedback(undefined);
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("copied");
    } catch {
      setManualText(text);
      setFeedback("manual");
    }
  }

  return <>
    {cloneElement(children, { onClick: share })}
    <dialog id={dialogId} aria-labelledby={titleId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-sm overflow-y-auto rounded-xl border border-border bg-card p-4 text-foreground backdrop:bg-overlay/40">
      <header className="mb-2 flex items-center justify-between gap-2">
        <h2 id={titleId} className="font-semibold">{label}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label={copy.close} onClick={() => getDialog()?.close()}>
          <X aria-hidden="true" />
        </Button>
      </header>
      <div className="grid gap-2">
        <a href={buildWhatsAppUrl("", message())} target="_blank" rel="noopener noreferrer"
          onClick={(event) => { event.currentTarget.href = buildWhatsAppUrl("", message()); }}
          className="flex min-h-11 items-center justify-center rounded-md bg-whatsapp px-3 text-sm font-semibold text-primary-foreground hover:bg-success-text focus-visible:outline-2 focus-visible:outline-primary">
          {copy.whatsapp}
        </a>
        <Button type="button" variant="outline" onClick={copyMessage}>{copy.copy}</Button>
        {feedback === "copied" && <p role="status" className="text-sm">{copy.copied}</p>}
        {feedback === "manual" && <label className="text-sm">{copy.manual}
          <textarea readOnly value={manualText} rows={4} onFocus={(event) => event.currentTarget.select()}
            className="mt-1 block w-full rounded-md border border-border p-2" />
        </label>}
      </div>
    </dialog>
  </>;
}
