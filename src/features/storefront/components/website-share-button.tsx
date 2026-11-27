"use client";

import { useId, useRef, useState } from "react";
import { Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { buildWhatsAppUrl } from "@/features/whatsapp/message";
import { buildWebsiteShare, type WebsiteShareOffer, type WebsiteShareSource } from "../website-share";

export function WebsiteShareButton({ source = "website" }: { source?: WebsiteShareSource }) {
  const locale = useLocale();
  const { websiteShare: copy } = getDictionary(locale);
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController>(null);
  const [offer, setOffer] = useState<WebsiteShareOffer | null>(null);
  const [loading, setLoading] = useState(false);
  const [native, setNative] = useState(false);
  const [feedback, setFeedback] = useState<"copied" | "manual">();
  const [manualText, setManualText] = useState("");

  function data() {
    return buildWebsiteShare(locale, source, offer);
  }

  function fullMessage() {
    const { text, url } = data();
    return `${text}\n\n${url}`;
  }

  async function open() {
    setFeedback(undefined);
    setOffer(null);
    setLoading(true);
    setNative(typeof navigator.share === "function");
    dialog.current?.showModal();
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch("/api/v1/website-share", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) return;
      const result = await response.json();
      if (!controller.signal.aborted && result.success) setOffer(result.data.offer);
    } catch {
      // Sharing remains available with the standard message.
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller && dialog.current?.open) setLoading(false);
    }
  }

  async function share() {
    try {
      await navigator.share(data());
      dialog.current?.close();
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") dialog.current?.close();
      else setNative(false);
    }
  }

  async function copyMessage() {
    const text = fullMessage();
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("copied");
    } catch {
      setManualText(text);
      setFeedback("manual");
    }
  }

  return <>
    {source === "website" ? (
      <button type="button" aria-label={copy.label} aria-haspopup="dialog" onClick={open}
        className="grid size-11 shrink-0 place-items-center rounded-md text-primary focus-visible:outline-2 focus-visible:outline-primary md:hover:text-primary-hover">
        <Share2 aria-hidden="true" className="size-[22px] md:size-4" />
      </button>
    ) : (
      <Button type="button" variant="outline" aria-haspopup="dialog" onClick={open}>
        <Share2 aria-hidden="true" />{copy.withFriends}
      </Button>
    )}
    <dialog ref={dialog} aria-labelledby={titleId} onClose={() => {
      if (!dialog.current?.open) request.current?.abort();
    }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-sm overflow-y-auto rounded-xl border border-border bg-card p-4 text-foreground backdrop:bg-overlay/40">
      <header className="mb-2 flex items-center justify-between gap-2">
        <h2 id={titleId} className="font-semibold">{copy.label}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label={copy.close} onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" />
        </Button>
      </header>
      {loading ? <p role="status" className="text-sm text-muted-foreground">{copy.loading}</p> : (
        <div className="grid gap-2">
          {native ? <Button type="button" onClick={share}>{copy.share}</Button> : <>
            <a href={buildWhatsAppUrl("", fullMessage())} target="_blank" rel="noopener noreferrer"
              onClick={(event) => { event.currentTarget.href = buildWhatsAppUrl("", fullMessage()); }}
              className="flex min-h-11 items-center justify-center rounded-md bg-whatsapp px-3 text-sm font-semibold text-primary-foreground hover:bg-success-text focus-visible:outline-2 focus-visible:outline-primary">
              {copy.whatsapp}
            </a>
            <Button type="button" variant="outline" onClick={copyMessage}>{copy.copy}</Button>
          </>}
          {feedback === "copied" && <p role="status" className="text-sm">{copy.copied}</p>}
          {feedback === "manual" && <label className="text-sm">{copy.manual}
            <textarea readOnly value={manualText} rows={4} onFocus={(event) => event.currentTarget.select()}
              className="mt-1 block w-full rounded-md border border-border p-2" />
          </label>}
        </div>
      )}
    </dialog>
  </>;
}
