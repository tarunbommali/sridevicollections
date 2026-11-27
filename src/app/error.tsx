"use client";

import { UnexpectedError } from "@/components/feedback/error-state";

export default function ErrorPage({ retry, reset }: { retry?: () => void; reset: () => void }) {
  return <UnexpectedError retry={retry ?? reset} />;
}
