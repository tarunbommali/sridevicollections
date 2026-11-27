"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribe(change: () => void) {
  window.addEventListener("online", change);
  window.addEventListener("offline", change);
  return () => {
    window.removeEventListener("online", change);
    window.removeEventListener("offline", change);
  };
}

export function OfflineBanner() {
  const offline = useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);
  return (
    <div role="status">
      {offline && <p className="flex items-center justify-center gap-2 border-b border-border bg-accent px-4 py-2 text-center text-sm text-foreground">
        <WifiOff aria-hidden="true" className="size-4 shrink-0 text-primary" />
        You’re offline. Check your internet connection before trying again.
      </p>}
    </div>
  );
}
