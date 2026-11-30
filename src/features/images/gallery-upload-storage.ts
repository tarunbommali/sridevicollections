import type { UploadedImage, UploadSession } from "./product-image-upload";

export type GalleryUploadJob = {
  id: string;
  file: File;
  productId?: string;
  sent?: UploadedImage;
  session?: UploadSession;
  error?: string;
};

const openQueue = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open("sridevi-gallery-uploads", 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore("jobs");
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error("Upload storage is blocked."));
});

async function access<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openQueue();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("jobs", mode);
      const request = action(tx.objectStore("jobs"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function restoreGalleryUploads(owner: string): Promise<GalleryUploadJob[]> {
  return access("readonly", (store) => store.getAll(IDBKeyRange.bound([owner], [owner, []])));
}

export function loadGalleryUpload(owner: string, id: string): Promise<GalleryUploadJob | undefined> {
  return access("readonly", (store) => store.get([owner, id]));
}

export async function saveGalleryUpload(owner: string, job: GalleryUploadJob) {
  await access("readwrite", (store) => store.put(job, [owner, job.id]));
}

export async function removeGalleryUpload(owner: string, id: string) {
  await access("readwrite", (store) => store.delete([owner, id]));
}
