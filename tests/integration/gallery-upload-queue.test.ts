import { afterEach, expect, it, vi } from "vitest";
import { createGalleryUploadQueue } from "@/features/images/gallery-upload-queue";
import type { GalleryUploadJob } from "@/features/images/gallery-upload-storage";
import type { UploadedImage } from "@/features/images/product-image-upload";

const { jobs, send, save } = vi.hoisted(() => ({
  jobs: new Map<string, GalleryUploadJob>(),
  send: vi.fn(),
  save: vi.fn(),
}));

vi.mock("@/features/images/gallery-upload-storage", () => ({
  restoreGalleryUploads: async () => [...jobs.values()],
  loadGalleryUpload: async (_owner: string, id: string) => jobs.get(id),
  saveGalleryUpload: async (_owner: string, job: GalleryUploadJob) => { jobs.set(job.id, job); },
  removeGalleryUpload: async (_owner: string, id: string) => { jobs.delete(id); },
}));

vi.mock("@/features/images/product-image-upload", async (original) => ({
  ...await original<typeof import("@/features/images/product-image-upload")>(),
  hashImageFile: async (file: File) => file.name,
  uploadProductImage: send,
  requestImageData: save,
}));

function photo(name: string) {
  return new File(["photo"], name, { type: "image/png" });
}

const stops: Array<() => void> = [];
function startQueue() {
  const queue = createGalleryUploadQueue("admin");
  stops.push(queue.start());
  return queue;
}

afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  jobs.clear();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("runs three uploads at a time and supports cancelling active and pending files", async () => {
  send.mockImplementation((_productId, _file, signal: AbortSignal) => new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  }));
  const queue = startQueue();
  await queue.enqueue(["one.png", "two.png", "three.png", "four.png", "five.png"].map(photo));
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(3));
  expect(queue.getSnapshot().entries.map(({ phase }) => phase)).toEqual(["uploading", "uploading", "uploading", "waiting", "waiting"]);

  queue.cancel(queue.getSnapshot().entries[0].id);
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(4));
  queue.cancel();
  expect(queue.getSnapshot().entries.map(({ phase }) => phase)).toEqual(["cancelled", "uploading", "uploading", "uploading", "cancelled"]);
});

it("recovers registration from IndexedDB state without uploading to Cloudinary again", async () => {
  const sent = { sessionId: "verified-session" } as UploadedImage;
  send.mockResolvedValue(sent);
  save.mockRejectedValueOnce(new Error("Could not save metadata")).mockResolvedValueOnce({});
  const queue = startQueue();
  await queue.enqueue([photo("one.png")], "product-id");
  await vi.waitFor(() => expect(queue.getSnapshot().entries[0].phase).toBe("failed"));
  expect(queue.getSnapshot().revision).toBe(0);
  expect([...jobs.values()][0].sent).toBe(sent);

  stops.pop()?.();
  const restored = startQueue();
  await vi.waitFor(() => expect(restored.getSnapshot().entries[0].phase).toBe("failed"));
  await restored.retry();
  await vi.waitFor(() => expect(restored.getSnapshot().entries[0].phase).toBe("completed"));
  expect(restored.getSnapshot().linkedRevision).toBe(1);
  expect(send).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledTimes(2);
  expect(jobs.size).toBe(0);
});

it("waits while offline and dispatches queued files after the online event", async () => {
  let online = false;
  vi.spyOn(navigator, "onLine", "get").mockImplementation(() => online);
  send.mockResolvedValue({ sessionId: "one" });
  save.mockResolvedValue({});
  const queue = startQueue();
  await queue.enqueue([photo("offline.png")]);
  expect(queue.getSnapshot().entries[0].phase).toBe("waiting");
  expect(send).not.toHaveBeenCalled();

  online = true;
  window.dispatchEvent(new Event("online"));
  await vi.waitFor(() => expect(queue.getSnapshot().entries[0].phase).toBe("completed"));
});
