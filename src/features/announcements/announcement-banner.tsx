"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Megaphone, X } from "lucide-react";
import { useLocale } from "@/components/shared/language-switcher";
import type { PublicAnnouncement } from "./service";

const dismissalKey = (id: string) => `slc_announcement_dismissed_v1:${id}`;

export function countdownParts(endsAt: string, now: number) {
  const seconds = Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000));
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
}

export function AnnouncementBanner() {
  const [current, setCurrent] = useState<PublicAnnouncement | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [now, setNow] = useState(0);
  const telugu = useLocale() === "te";

  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    async function load() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const response = await fetch("/api/v1/announcement", { signal: controller.signal });
        if (!response.ok) return;
        const result = await response.json();
        if (controller.signal.aborted || !result.success) return;
        const announcement: PublicAnnouncement | null = result.data.announcement;
        if (announcement) {
          try {
            if (localStorage.getItem(dismissalKey(announcement.id))) {
              setDismissed((ids) => ids.includes(announcement.id) ? ids : [...ids, announcement.id]);
            }
          } catch { /* Dismissals still work for this visit. */ }
        }
        setNow(Date.now());
        setCurrent(announcement);
      } catch { /* Store navigation remains available if the campaign cannot load. */ }
      finally { loading = false; }
    }
    void load();
    const refresh = window.setInterval(load, 30_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      window.clearInterval(refresh);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  const endsAt = current?.ends_at;
  useEffect(() => {
    if (!endsAt) return;
    const end = Date.parse(endsAt);
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= end) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  if (!current || (endsAt && Date.parse(endsAt) <= now) ||
    (current.is_dismissible && dismissed.includes(current.id))) return null;

  const labels = telugu ? ["రోజులు", "గం", "ని", "సె"] : ["Days", "Hrs", "Min", "Sec"];
  const description = telugu ? current.description_te || current.description : current.description;
  const timer = current.show_countdown && endsAt ? countdownParts(endsAt, now) : null;
  const cta = current.cta_label && current.cta_href;
  return <aside aria-label={telugu ? "దుకాణ ప్రకటన" : "Store announcement"} className="bg-secondary text-foreground">
    <div className="storefront-container relative grid gap-2 py-2 md:flex md:items-center md:gap-4">
      <div className={`flex min-w-0 flex-1 items-start gap-2 ${current.is_dismissible ? "pr-11 md:pr-0" : ""}`}>
        <Megaphone aria-hidden="true" className="mt-0.5 size-[18px] shrink-0 text-gold" />
        <div className="min-w-0 wrap-anywhere">
          <p className="text-sm font-semibold">{telugu ? current.title_te || current.title : current.title}</p>
          {(description || current.couponCode) && <p className="text-xs text-muted-foreground">
            {description}{description && current.couponCode ? " · " : ""}
            {current.couponCode && <strong>{telugu ? "కోడ్" : "Code"} {current.couponCode}</strong>}
          </p>}
        </div>
      </div>
      {(timer || cta) && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {timer && <div aria-label={telugu ? "మిగిలిన సమయం" : "Time remaining"} className="flex gap-1.5">
          {timer.map((value, index) => <div key={labels[index]} className="min-w-8 text-center">
            <span className="block rounded bg-card px-1.5 py-0.5 text-sm font-semibold tabular-nums">{String(value).padStart(2, "0")}</span>
            <span className="text-[10px] text-muted-foreground">{labels[index]}</span>
          </div>)}
        </div>}
        {current.cta_label && current.cta_href && <Link href={current.cta_href}
          className="inline-flex min-h-11 min-w-0 max-w-full items-center rounded-md bg-primary px-3 text-sm font-semibold wrap-anywhere text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          {telugu ? current.cta_label_te || current.cta_label : current.cta_label}
        </Link>}
      </div>}
      {current.is_dismissible && <button type="button" aria-label={telugu ? "ప్రకటన మూసివేయండి" : "Dismiss announcement"}
        className="absolute top-1 right-2 grid size-11 shrink-0 place-items-center rounded-md hover:bg-card focus-visible:outline-2 focus-visible:outline-primary md:static"
        onClick={() => {
          setDismissed((ids) => [...ids, current.id]);
          try { localStorage.setItem(dismissalKey(current.id), "1"); } catch { /* Storage may be disabled. */ }
        }}><X aria-hidden="true" className="size-4" /></button>}
    </div>
  </aside>;
}
