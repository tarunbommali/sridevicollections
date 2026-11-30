"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { createGalleryUploadQueue } from "../gallery-upload-queue";

const UploadsContext = createContext<ReturnType<typeof createGalleryUploadQueue> | null>(null);
const emptyQueue = createGalleryUploadQueue("");

export function useGalleryUploads() {
  const queue = useContext(UploadsContext) ?? emptyQueue;
  const uploadState = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getServerSnapshot);
  return { queue, ...uploadState };
}

export function useGalleryUploadLinkedRevision() {
  const queue = useContext(UploadsContext) ?? emptyQueue;
  return useSyncExternalStore(queue.subscribe, () => queue.getSnapshot().linkedRevision, () => 0);
}

const phaseLabel = {
  waiting: "Waiting",
  uploading: "Uploading",
  saving: "Saving to gallery",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

function UploadManager() {
  const { queue, entries, offline, storageUnavailable } = useGalleryUploads();
  const [minimized, setMinimized] = useState(false);
  const completed = entries.filter(({ phase }) => phase === "completed").length;
  const uploading = entries.filter(({ phase }) => phase === "uploading").length;
  const saving = entries.filter(({ phase }) => phase === "saving").length;
  const waiting = entries.filter(({ phase }) => phase === "waiting").length;
  const failed = entries.filter(({ phase }) => phase === "failed").length;
  const cancelled = entries.length - completed - uploading - saving - waiting - failed;
  const unfinished = uploading + saving + waiting;

  useEffect(() => {
    if (!unfinished) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unfinished]);

  if (!entries.length) return null;
  const total = entries.length - cancelled;
  const percent = total ? Math.round(completed / total * 100) : 0;
  return (
    <aside aria-label="Photo uploads" className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-lg md:inset-x-auto md:right-6 md:bottom-6 md:w-96">
      <div className="flex items-center justify-between gap-2 px-4 py-2">
        <div className="min-w-0">
          <h2 className="font-semibold">Photo uploads</h2>
          <p role="status" className="text-xs text-muted-foreground">{completed} of {total} completed · {percent}%{failed ? ` · ${failed} failed` : ""}</p>
        </div>
        <Button type="button" size="sm" variant="ghost" aria-expanded={!minimized} aria-controls="gallery-upload-details" onClick={() => setMinimized(!minimized)}>
          {minimized ? "Expand" : "Minimize"}
        </Button>
      </div>
      <progress aria-label="Overall photo upload progress" value={completed} max={total || 1} className="block h-1 w-full accent-primary" />
      <div id="gallery-upload-details" hidden={minimized}>
        <div className="space-y-1 px-4 py-2 text-xs text-muted-foreground">
          <p>{completed} completed · {uploading} uploading · {saving} saving · {waiting} waiting · {failed} failed{cancelled ? ` · ${cancelled} cancelled` : ""}</p>
          {offline && <p role="status">Offline. Waiting for a connection.</p>}
          {storageUnavailable && <p role="status">This browser could not save the queue for recovery after a refresh.</p>}
        </div>
        <ul className="max-h-[30dvh] divide-y divide-border overflow-auto border-y border-border">
          {entries.map(({ id, file, phase, progress, error }) => (
            <li key={id} className="flex items-center justify-between gap-2 px-4 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate" title={file.name}>{file.name}</p>
                <p className="text-xs text-muted-foreground">{phaseLabel[phase]}{phase === "uploading" ? ` · ${progress}%` : ""}</p>
                {phase === "failed" && <p className="text-xs text-destructive">{error}</p>}
              </div>
              {phase === "failed" && <Button type="button" variant="ghost" size="sm" aria-label={`Retry ${file.name}`} onClick={() => void queue.retry(id)}>Retry</Button>}
              {(phase === "waiting" || phase === "uploading") && <Button type="button" variant="ghost" size="sm" aria-label={`Cancel ${file.name}`} onClick={() => queue.cancel(id)}>Cancel</Button>}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-1 px-2 py-1">
          {!!failed && <Button type="button" size="sm" variant="ghost" onClick={() => void queue.retry()}>Retry failed</Button>}
          {!!waiting && <Button type="button" size="sm" variant="ghost" onClick={() => queue.cancel()}>Cancel pending</Button>}
          {!!(completed + cancelled) && <Button type="button" size="sm" variant="ghost" onClick={queue.clear}>Clear finished</Button>}
        </div>
      </div>
    </aside>
  );
}

export function GalleryUploadsProvider({ ownerId, children }: { ownerId: string; children: ReactNode }) {
  const [queue] = useState(() => createGalleryUploadQueue(ownerId));
  useEffect(() => queue.start(), [queue]);
  return <UploadsContext.Provider value={queue}>{children}<UploadManager /></UploadsContext.Provider>;
}
