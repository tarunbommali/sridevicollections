import { CircleAlert, X } from "lucide-react";

export function ProductErrorToast({ error, onDismiss }: { error: string | null; onDismiss: () => void }) {
  if (!error) return null;
  return (
    <div className="fixed inset-x-4 top-4 z-50 flex items-start gap-3 rounded-lg border border-destructive/30 bg-card p-3 text-sm text-foreground shadow-lg sm:left-auto sm:right-6 sm:w-96">
      <CircleAlert aria-hidden="true" className="mt-1 size-5 shrink-0 text-destructive" />
      <div role="alert" className="min-w-0 flex-1 break-words pt-1">{error}</div>
      <button type="button" aria-label="Dismiss notification" onClick={onDismiss}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
