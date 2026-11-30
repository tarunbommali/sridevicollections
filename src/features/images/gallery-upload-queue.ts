import { hashImageFile, imageJson, isTransientImageError, requestImageData, uploadProductImage, uploadSessionExpired } from "./product-image-upload";
import { loadGalleryUpload, removeGalleryUpload, restoreGalleryUploads, saveGalleryUpload, type GalleryUploadJob } from "./gallery-upload-storage";

const limit = 3;
type Phase = "waiting" | "uploading" | "saving" | "completed" | "failed" | "cancelled";
type Entry = GalleryUploadJob & { phase: Phase; progress: number };
type Snapshot = { entries: Entry[]; ready: boolean; offline: boolean; storageUnavailable: boolean; revision: number; linkedRevision: number };
const initial: Snapshot = { entries: [], ready: false, offline: false, storageUnavailable: false, revision: 0, linkedRevision: 0 };

function backoff(attempt: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const aborted = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", aborted);
      resolve();
    }, 1000 * 2 ** attempt);
    signal.addEventListener("abort", aborted, { once: true });
  });
}

export function createGalleryUploadQueue(owner: string) {
  let snapshot = initial;
  let lifecycle: AbortController | undefined;
  const listeners = new Set<() => void>();
  const active = new Map<string, AbortController>();
  const persisted = new Set<string>();
  const staging = new Set<string>();

  function update(patch: Partial<Snapshot>) {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((listener) => listener());
  }

  function change(id: string, patch: Partial<Entry>) {
    update({ entries: snapshot.entries.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) });
  }

  async function persist(job: GalleryUploadJob) {
    try {
      await saveGalleryUpload(owner, job);
      persisted.add(job.id);
    } catch {
      update({ storageUnavailable: true });
    }
  }

  async function forget(id: string) {
    try {
      if (persisted.has(id)) await removeGalleryUpload(owner, id);
      persisted.delete(id);
    } catch {
      update({ storageUnavailable: true });
    }
  }

  async function process(entry: Entry, signal: AbortSignal, sourceHash: string) {
    const { id, file, productId } = entry;
    let sent = entry.sent;
    let session = entry.session;
    for (let attempt = 0; ; attempt++) {
      try {
        signal.throwIfAborted();
        if (!sent) {
          change(id, { phase: "uploading", progress: 0 });
          if (session && Date.now() - session.timestamp * 1000 >= 14 * 60 * 1000) session = undefined;
          sent = await uploadProductImage(productId, file, signal, (progress) => change(id, { progress }), undefined, {
            session, sourceHash,
            async onSession(signed) {
              session = signed;
              change(id, { session });
              await persist({ id, file, productId, session });
              if (snapshot.entries.find((item) => item.id === id)?.phase === "cancelled") await forget(id);
            },
          });
          session = undefined;
          change(id, { phase: "saving", sent, session, progress: 100 });
          await persist({ id, file, productId, sent });
        }
        signal.throwIfAborted();
        change(id, { phase: "saving", progress: 100 });
        if (productId) {
          await requestImageData(`/api/v1/admin/products/${productId}/images`, "Could not attach the image.", imageJson("POST", sent, signal));
        } else {
          await requestImageData("/api/v1/admin/gallery", "Could not save the image.", imageJson("POST", { action: "register", sessionId: sent.sessionId }, signal));
        }
        await forget(id);
        change(id, { phase: "completed", progress: 100, error: undefined });
        update({ revision: snapshot.revision + 1, linkedRevision: snapshot.linkedRevision + Number(Boolean(productId)) });
        return;
      } catch (cause) {
        if (signal.aborted) throw cause;
        if (uploadSessionExpired(cause)) {
          // The expired session cannot finalize. A fresh signature is explicitly required on manual retry.
          change(id, { sent: undefined });
          sent = undefined;
        }
        if (attempt >= 2 || snapshot.offline || !isTransientImageError(cause)) {
          const error = cause instanceof Error ? cause.message : "Could not upload the photo.";
          await persist({ id, file, productId, sent, session, error: snapshot.offline ? undefined : error });
          signal.throwIfAborted();
          change(id, { phase: snapshot.offline ? "waiting" : "failed", error, sent, session });
          return;
        }
        await backoff(attempt, signal);
      }
    }
  }

  function pump() {
    if (!lifecycle || !snapshot.ready || snapshot.offline) return;
    for (const entry of snapshot.entries) {
      if (active.size >= limit) return;
      if (entry.phase !== "waiting" || active.has(entry.id) || staging.has(entry.id)) continue;
      const controller = new AbortController();
      active.set(entry.id, controller);
      change(entry.id, { phase: entry.sent ? "saving" : "uploading" });
      const run = async () => {
        controller.signal.throwIfAborted();
        let job: GalleryUploadJob | undefined = entry;
        if (persisted.has(entry.id)) {
          try {
            job = await loadGalleryUpload(owner, entry.id);
          } catch {
            update({ storageUnavailable: true });
          }
        }
        if (job?.error) change(entry.id, { phase: "failed", error: job.error, sent: job.sent });
        else if (job) {
          const sourceHash = job.sent ? "" : await hashImageFile(job.file);
          const send = () => process({ ...entry, sent: job.sent, session: job.session }, controller.signal, sourceHash);
          if (navigator.locks && sourceHash) {
            await navigator.locks.request(`sridevi-gallery-file:${owner}:${sourceHash}`, { signal: controller.signal }, send);
          } else {
            await send();
          }
        }
        else change(entry.id, { phase: "completed", progress: 100 });
      };
      const work = navigator.locks && persisted.has(entry.id)
        ? navigator.locks.request(`sridevi-gallery:${owner}:${entry.id}`, { signal: controller.signal }, run)
        : run();
      void work.catch((cause: unknown) => {
        const current = snapshot.entries.find(({ id }) => id === entry.id);
        if (!current || current.phase === "cancelled") return;
        if (controller.signal.aborted) change(entry.id, { phase: "waiting" });
        else change(entry.id, { phase: "failed", error: cause instanceof Error ? cause.message : "Upload failed." });
      }).finally(() => {
        active.delete(entry.id);
        pump();
      });
    }
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
    start() {
      const controller = new AbortController();
      lifecycle = controller;
      const connectivity = () => {
        update({ offline: !navigator.onLine });
        if (!snapshot.offline) pump();
        else for (const entry of snapshot.entries) {
          if (entry.phase === "uploading") active.get(entry.id)?.abort();
        }
      };
      connectivity();
      window.addEventListener("online", connectivity, { signal: controller.signal });
      window.addEventListener("offline", connectivity, { signal: controller.signal });
      void restoreGalleryUploads(owner).then((jobs) => {
        if (controller.signal.aborted) return;
        const existing = new Set(snapshot.entries.map(({ id }) => id));
        const recovered = jobs.filter(({ id }) => !existing.has(id)).map((job): Entry => {
          persisted.add(job.id);
          return { ...job, phase: job.error ? "failed" : "waiting", progress: job.sent ? 100 : 0 };
        });
        update({ entries: [...snapshot.entries, ...recovered], ready: true });
        pump();
      }).catch(() => {
        if (controller.signal.aborted) return;
        update({ ready: true, storageUnavailable: true });
        pump();
      });
      return () => {
        controller.abort();
        lifecycle = undefined;
        active.forEach((upload) => upload.abort());
      };
    },
    async enqueue(files: File[], productId?: string) {
      const jobs = files.map((file) => ({ id: crypto.randomUUID(), file, productId }));
      jobs.forEach(({ id }) => staging.add(id));
      update({ entries: [...snapshot.entries, ...jobs.map((job): Entry => ({ ...job, phase: "waiting", progress: 0 }))] });
      await Promise.all(jobs.map(async (job) => {
        await persist(job);
        staging.delete(job.id);
        if (!snapshot.entries.some(({ id, phase }) => id === job.id && phase === "waiting")) await forget(job.id);
        pump();
      }));
    },
    async retry(id?: string) {
      const failed = snapshot.entries.filter((entry) => entry.phase === "failed" && (!id || entry.id === id));
      await Promise.all(failed.map(async (entry) => {
        const { id, file, productId, sent, session } = entry;
        staging.add(id);
        change(id, { phase: "waiting", error: undefined });
        await persist({ id, file, productId, sent, session });
        staging.delete(id);
        if (!snapshot.entries.some((current) => current.id === id && current.phase === "waiting")) await forget(id);
        pump();
      }));
    },
    cancel(id?: string) {
      for (const entry of snapshot.entries) {
        if (id ? entry.id !== id || !["waiting", "uploading", "failed"].includes(entry.phase) : entry.phase !== "waiting") continue;
        change(entry.id, { phase: "cancelled" });
        active.get(entry.id)?.abort();
        if (!staging.has(entry.id)) void forget(entry.id);
      }
    },
    clear() {
      update({ entries: snapshot.entries.filter(({ phase }) => phase !== "completed" && phase !== "cancelled") });
    },
  };
}
