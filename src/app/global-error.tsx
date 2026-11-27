"use client";

import { UnexpectedError } from "@/components/feedback/error-state";
import "./globals.css";

export default function GlobalError({ retry, reset }: { retry?: () => void; reset: () => void }) {
  return <html lang="en"><body className="min-h-screen bg-background text-foreground">
    <UnexpectedError retry={retry ?? reset} />
  </body></html>;
}
