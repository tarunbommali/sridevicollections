"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Grid2X2, List, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader } from "@/components/ui/sheet";
import { PhotoProductPicker, type PhotoProduct } from "@/features/products/components/photo-product-picker";
import { cloudinaryScaledImage } from "@/lib/cloudinary/delivery";
import { cn } from "@/lib/utils";
import { IMAGE_UPLOAD_ACCEPT, validateImageUpload } from "../client-compress";
import { galleryName, galleryPageSize, imageBaseName, imageExtension, makeGalleryNames,
  type GalleryImage, type GalleryLink, type GalleryMutation, type GalleryPage } from "../gallery-contract";
import { imageJson, requestImageData, uploadProductImage, uploadSessionExpired, type UploadedImage } from "../product-image-upload";
import type { ProductImageRow } from "../service";
import { useGalleryUploads } from "./gallery-uploads-provider";
import { FolderMigrationPreview } from "./folder-migration-preview";

const endpoint = "/api/v1/admin/gallery";
const statuses = { all: "All images", linked: "Linked", unassigned: "Unassigned" } as const;
type Status = keyof typeof statuses;
type Panel = "details" | "rename" | "assign" | "filter" | "productFilter" | "delete" | "upload" | null;
type UploadBatch = { files: File[]; skipped: number };
type Category = { id: string; name: string };

export function ProductGallery({ categories, linkToProduct, onChanged, onBusyChange }: {
  categories: Category[];
  linkToProduct?: { id: string; name: string };
  onChanged: () => Promise<void>;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { queue, entries: uploads, revision: uploadRevision, ready: uploadReady } = useGalleryUploads();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [categoryId, setCategoryId] = useState("");
  const [productFilter, setProductFilter] = useState<PhotoProduct>();
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ query: string; data?: GalleryPage; error?: string }>();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selected, setSelected] = useState<string[]>([]);
  const [focused, setFocused] = useState<GalleryImage>();
  const [panel, setPanel] = useState<Panel>(null);
  const [folderPreviewOpen, setFolderPreviewOpen] = useState(false);
  const [source, setSource] = useState<GalleryLink>();
  const [assignment, setAssignment] = useState<"link" | "reassign">("link");
  const [targets, setTargets] = useState<GalleryImage[]>([]);
  const [name, setName] = useState("");
  const [renameMode, setRenameMode] = useState<"individual" | "custom" | "product">("individual");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [upload, setUpload] = useState<{ file: File; replacement: GalleryLink; sent?: UploadedImage }>();
  const [batch, setBatch] = useState<UploadBatch>();
  const uploadInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const categoriesById = new Map(categories.map(({ id, name }) => [id, name]));
  const params = new URLSearchParams({ search: search.trim(), status, page: String(page) });
  if (categoryId) params.set("categoryId", categoryId);
  if (productFilter) params.set("productId", productFilter.id);
  const query = params.toString();

  const current = result?.query === query ? result : undefined;
  const data = current?.data;
  const images = data?.images ?? [];
  const selection = images.filter(({ id }) => selected.includes(id));
  const previewNames = makeGalleryNames(targets, name, renameMode);
  const currentImage = images.find(({ id }) => id === focused?.id) ?? focused;
  const currentLink = currentImage?.links.find(({ id }) => id === source?.id) ?? currentImage?.links[0];

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const data = await requestImageData<GalleryPage>(`${endpoint}?${query}`, "Could not load the gallery.", { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ query, data });
      } catch (cause) {
        if (!controller.signal.aborted) setResult({ query, error: (cause as Error).message });
      }
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, revision, uploadRevision]);

  function resetPage() {
    setPage(1);
    setSelected([]);
  }

  function showPanel(next: Panel) {
    setError("");
    setPanel(next);
  }

  function closePanel() {
    if (!busy) { setBatch(undefined); showPanel(null); }
  }

  async function perform(operation: () => Promise<unknown>, success: string, refreshProducts = false, renamed?: Map<string, string>) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    setNotice("");
    try {
      await operation();
      setNotice(success);
      if (renamed) {
        setResult((previous) => previous?.query === query && previous.data ? {
          query,
          data: { ...previous.data, images: previous.data.images.map((image) => ({
            ...image, displayName: renamed.get(image.id) ?? image.displayName,
          })) },
        } : previous);
      }
      setRevision((previous) => previous + 1);
      setSelected([]);
      setPanel(null);
      if (refreshProducts) void onChanged().catch(() => {});
      return true;
    } catch (cause) {
      setNotice("");
      setError(cause instanceof Error ? cause.message : "Could not complete this gallery action.");
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  function mutate(body: GalleryMutation, success: string, refreshProducts = false) {
    const renamed = body.action === "rename" ? new Map(previewNames.map(({ id, next }) => [id, next])) : undefined;
    return perform(() => requestImageData(endpoint, "Could not update the gallery.", imageJson("POST", body)), success, refreshProducts, renamed);
  }

  function startRename(items: GalleryImage[]) {
    const individual = items.length === 1;
    setTargets(items);
    setRenameMode(individual ? "individual" : "custom");
    setName(individual ? imageBaseName(items[0].displayName) : "");
    showPanel("rename");
  }

  function startAssignment(items: GalleryImage[], mode: typeof assignment, link?: GalleryLink) {
    setTargets(items);
    setAssignment(mode);
    setSource(link);
    showPanel("assign");
  }

  function assignTo(productId: string) {
    const ids = targets.filter((item) => assignment === "reassign" || !item.links.some((link) => link.productId === productId)).map(({ id }) => id);
    if (!ids.length) { setError("These images are already linked to this product."); return; }
    if (assignment === "reassign" && source) {
      void mutate({ action: "reassign", ids, source: source.productId, target: productId }, "Image reassigned.", true);
    } else {
      void mutate({ action: "link", ids, target: productId }, "Images linked.", true);
    }
  }

  async function move(link: GalleryLink, direction: -1 | 1) {
    const url = `/api/v1/admin/products/${link.productId}/images`;
    await perform(async () => {
      const { images } = await requestImageData<{ images: ProductImageRow[] }>(url, "Could not load product gallery order.");
      const ids = images.map(({ id }) => id);
      const from = ids.indexOf(link.id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= ids.length) throw new Error("The image is already at the edge of the gallery.");
      [ids[from], ids[to]] = [ids[to], ids[from]];
      await requestImageData(`${url}/reorder`, "Could not save gallery order.", imageJson("PATCH", { imageIds: ids }));
    }, "Gallery order updated.", true);
  }

  function uploadPhoto(entry: NonNullable<typeof upload>) {
    setUpload(entry);
    void perform(async () => {
      const signal = new AbortController().signal;
      const sent = entry.sent ?? await uploadProductImage(entry.replacement.productId, entry.file, signal,
        (percent) => setNotice(`Uploading ${percent}%`), entry.replacement.id);
      setUpload({ ...entry, sent });
      try {
        await requestImageData(`/api/v1/admin/products/${entry.replacement.productId}/images`, "Could not replace this image.",
          imageJson("POST", { ...sent, replaceImageId: entry.replacement.id }));
        resetPage();
        setUpload(undefined);
      } catch (cause) {
        if (uploadSessionExpired(cause)) setUpload({ ...entry, sent: undefined });
        throw cause;
      }
    }, "Product photo replaced.", true);
  }

  function selectUploadFiles(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (!files.length) return;

    const eligible: File[] = [];
    let validationError = "";
    for (const file of files) {
      try {
        validateImageUpload(file);
        eligible.push(file);
      } catch (cause) {
        validationError = cause instanceof Error ? cause.message : "Invalid image.";
      }
    }
    setNotice("");
    if (!eligible.length) {
      setError(files.length === 1 ? validationError : "No supported photos found. Choose JPEG, PNG, or WebP images up to 20 MB each.");
      return;
    }
    setBatch({ files: eligible, skipped: files.length - eligible.length });
    showPanel("upload");
  }

  function uploadBatch(productId?: string) {
    if (!batch || busy) return;
    void queue.enqueue(batch.files, productId);
    setSearch("");
    setCategoryId("");
    setProductFilter(undefined);
    setStatus(productId ? "linked" : "unassigned");
    resetPage();
    closePanel();
  }

  const filters = (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Gallery category" value={categoryId} className="min-h-10 min-w-0 rounded-md border border-border bg-background px-2 text-sm"
        onChange={(event) => { setCategoryId(event.target.value); resetPage(); }}>
        <option value="">All categories</option>
        {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
      <Button type="button" variant="outline" size="sm" onClick={() => showPanel("productFilter")}>{productFilter?.name ?? "Filter by product"}</Button>
      {productFilter && <Button type="button" variant="ghost" size="sm" onClick={() => { setProductFilter(undefined); resetPage(); }}>Clear product filter</Button>}
    </div>
  );

  return (
    <section aria-label="Product Gallery" className="min-w-0 space-y-4 [&_button]:rounded-md [&_button]:normal-case [&_button]:tracking-normal">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-lg font-semibold">Product Gallery</h2><p className="text-sm text-muted-foreground">
          {linkToProduct ? `Select images for ${linkToProduct.name}` : data ? `${data.total} ${data.total === 1 ? "image" : "images"}` : "Manage product images"}
        </p>{linkToProduct && <Link className="text-sm text-primary underline" href={`/admin/products/${linkToProduct.id}/edit#product-images`}>Return to product photos</Link>}</div>
        <input ref={uploadInput} type="file" accept={IMAGE_UPLOAD_ACCEPT} aria-label="Upload to Product Gallery" multiple hidden
          onChange={(event) => selectUploadFiles(event.currentTarget)} />
        <input ref={folderInput} type="file" webkitdirectory="" aria-label="Upload a folder to Product Gallery" multiple hidden
          onChange={(event) => selectUploadFiles(event.currentTarget)} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setFolderPreviewOpen(true)}>Folder migration preview</Button>
          <Button type="button" variant="outline" disabled={busy || !data || !uploadReady} onClick={() => uploadInput.current?.click()}>
            Select images
          </Button>
          <Button type="button" variant="outline" disabled={busy || !data || !uploadReady} onClick={() => folderInput.current?.click()}>
            Select folder
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <input type="search" aria-label="Search gallery" placeholder="Search filename, product name or SKU" value={search} maxLength={120}
          className="min-h-10 min-w-0 flex-1 basis-52 rounded-md border border-border bg-background px-3 text-sm"
          onChange={(event) => { setSearch(event.target.value); resetPage(); }} />
        <div className="hidden md:block">{filters}</div>
        <Button type="button" className="md:hidden" variant="outline" size="sm" onClick={() => showPanel("filter")}><SlidersHorizontal /> Filters</Button>
        <div className="hidden gap-1 md:flex">
          <Button type="button" aria-label="Grid view" aria-pressed={view === "grid"} variant="ghost" size="icon" onClick={() => setView("grid")}><Grid2X2 /></Button>
          <Button type="button" aria-label="List view" aria-pressed={view === "list"} variant="ghost" size="icon" onClick={() => setView("list")}><List /></Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(statuses) as Status[]).map((value) => <Button type="button" key={value} size="sm" aria-pressed={status === value}
          variant={status === value ? "secondary" : "ghost"} onClick={() => { setStatus(value); resetPage(); }}>
          {statuses[value]}{data?.counts && <span className="tabular-nums text-muted-foreground">{data.counts[value]}</span>}
        </Button>)}
      </div>
      {!panel && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm" aria-live="polite">{notice}</p>}
      {upload && !busy && <Button type="button" variant="outline" size="sm" onClick={() => uploadPhoto(upload)}>Retry upload</Button>}
      {current?.error && <p role="alert" className="text-sm text-destructive">{current.error}</p>}
      {!current && <div role="status" aria-label="Loading images" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => <div key={index} className="aspect-square rounded-lg bg-muted" />)}
      </div>}
      {data && <>
        {images.length === 0 ? <p className="rounded-lg border border-border p-5 text-sm text-muted-foreground">No images match these filters.</p> :
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selection.length === images.length}
            onChange={() => setSelected(selection.length === images.length ? [] : images.map(({ id }) => id))} /> Select page</label>}
        <ul className={cn("grid grid-cols-2 gap-3", view === "grid" ? "md:grid-cols-4 xl:grid-cols-6" : "md:grid-cols-1")}>
          {images.map((item) => (
            <li key={item.id} className={cn("min-w-0 space-y-2 rounded-lg border border-border bg-card p-2",
              selected.includes(item.id) && "border-primary", view === "list" && "md:flex md:items-center md:gap-4 md:space-y-0")}>
              <input type="checkbox" aria-label={`Select ${item.displayName}`} checked={selected.includes(item.id)}
                onChange={() => setSelected((previous) => previous.includes(item.id) ? previous.filter((id) => id !== item.id) : [...previous, item.id])} />
              <button type="button" aria-label={`Preview ${item.displayName}`} onClick={() => { setFocused(item); setSource(item.links[0]); showPanel("details"); }}
                className={cn("block w-full overflow-hidden rounded-md bg-muted/35", view === "list" && "md:w-16 md:shrink-0")}>
                <Image src={cloudinaryScaledImage(item.url, 320)} alt="" width={320} height={240} unoptimized className="aspect-[4/3] w-full object-contain" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium" title={item.displayName}>{item.displayName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {item.links.length === 0 ? "Unassigned" : item.links.length === 1 ? `${item.links[0].name} · ${item.links[0].sku}` : `Linked to ${item.links.length} products`}
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" className="md:ml-auto" onClick={() => startRename([item])}>Rename</Button>
            </li>
          ))}
        </ul>
        {selection.length > 0 && <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
          <span className="mr-auto text-sm font-medium">{selection.length} selected</span>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => startRename(selection)}>Rename selected</Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => startAssignment(selection, "link")}>{linkToProduct ? `Link to ${linkToProduct.name}` : "Link to product"}</Button>
          {selection.every(({ links }) => links.length === 0) && <Button type="button" variant="ghost" size="sm" disabled={busy}
            onClick={() => { setTargets(selection); showPanel("delete"); }}>Delete selected</Button>}
        </div>}
        {(page > 1 || data.total > galleryPageSize) && <nav aria-label="Gallery pagination" className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => { setPage(page - 1); setSelected([]); }}>Previous page</Button>
          <span className="text-sm text-muted-foreground">Page {page}</span>
          <Button type="button" variant="outline" size="sm" disabled={page * galleryPageSize >= data.total}
            onClick={() => { setPage(page + 1); setSelected([]); }}>Next page</Button>
        </nav>}
      </>}

      <Sheet open={panel !== null} onOpenChange={(open) => { if (!open) closePanel(); }}
        side={panel === "details" ? "panel" : "responsive"} labelledBy="product-gallery-panel-title" closeLabel="Close gallery panel">
        <SheetContent className="gap-4">
          <SheetHeader><h3 id="product-gallery-panel-title" className="break-words font-semibold">
            {panel === "details" ? currentImage?.displayName : panel === "rename" ? targets.length === 1 ? "Rename image" : "Rename selected images"
              : panel === "assign" ? assignment === "reassign" ? "Reassign image" : "Link images to product"
                : panel === "delete" ? "Delete permanently" : panel === "upload" ? "Upload photos" : "Gallery filters"}
          </h3></SheetHeader>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {panel === "filter" && filters}
          {panel === "upload" && batch && <>
            <p className="text-sm text-muted-foreground">{batch.files.length} {batch.files.length === 1 ? "photo" : "photos"} ready to upload.</p>
            {!!batch.skipped && <p className="text-sm text-muted-foreground">
              {batch.skipped} {batch.skipped === 1 ? "file was" : "files were"} skipped. Photos must be JPEG, PNG, or WebP and between 1 byte and 20 MB.
            </p>}
            <Button type="button" disabled={busy} onClick={() => uploadBatch()}>Upload as unassigned</Button>
            <p className="text-sm font-medium">Or choose an existing product</p>
            <PhotoProductPicker selectedCount={batch.files.length} suggestedTerms={[]} categories={categoriesById}
              pendingFor={(id) => uploads.filter(({ productId, phase }) =>
                productId === id && (phase === "waiting" || phase === "uploading" || phase === "saving")).length}
              actionLabel="Upload and link photos" disabled={busy} onAssign={(product) => uploadBatch(product.id)} />
            <Button type="button" variant="ghost" disabled={busy} onClick={closePanel}>Cancel upload</Button>
          </>}
          {panel === "productFilter" && <PhotoProductPicker selectedCount={0} suggestedTerms={[]} categories={categoriesById} pendingFor={() => 0}
            filterOnly onAssign={(product) => { setProductFilter(product); resetPage(); closePanel(); }} />}
          {panel === "rename" && <form className="space-y-4" onSubmit={async (event) => {
            event.preventDefault();
            if (previewNames.some(({ name }) => !galleryName.safeParse(name).success)) { setError("Enter a valid name for each image."); return; }
            await mutate({ action: "rename", names: previewNames.map(({ id, name }) => ({ id, name })) }, targets.length === 1 ? "Image renamed." : "Images renamed.");
          }}>
            {targets.length > 1 && <label className="block text-sm">Rename method
              <select value={renameMode} onChange={(event) => setRenameMode(event.target.value as typeof renameMode)}
                className="mt-1 block min-h-10 w-full rounded-md border border-border bg-background px-3">
                <option value="custom">Custom base name</option>
                <option value="product" disabled={targets.some(({ links }) => links.length !== 1)}>Rename using product name</option>
              </select>
            </label>}
            {renameMode !== "product" && <label className="block text-sm">{renameMode === "individual" ? "Image name" : "Base name"}
              <span className="mt-1 flex items-center gap-2">
                <input aria-label={renameMode === "individual" ? "Image name" : "Base name"}
                  value={name} onChange={(event) => setName(event.target.value)} maxLength={230} autoFocus
                  className="min-h-10 min-w-0 flex-1 rounded-md border border-border bg-background px-3" />
                {renameMode === "individual" && <span className="text-muted-foreground">{imageExtension(targets[0].originalFilename)}</span>}
              </span>
            </label>}
            {renameMode === "individual" && targets[0]?.links.length === 1 && (
              <Button type="button" variant="ghost" size="sm" disabled={busy}
                onClick={() => setName(makeGalleryNames(targets, "", "product")[0].name)}>Use product name</Button>
            )}
            {targets.length > 1 && <table aria-label="Rename preview" className="w-full table-fixed rounded-md border border-border text-left text-sm">
              <thead className="border-b border-border bg-muted/45 text-xs">
                <tr><th scope="col" className="p-2">Current filename</th><th scope="col" className="p-2">New filename</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {previewNames.map((item) => <tr key={item.id}>
                  <td className="break-all p-2 text-muted-foreground">{item.previous}</td>
                  <td className="break-all p-2">{item.name ? item.next : "—"}</td>
                </tr>)}
              </tbody>
            </table>}
            <div className="flex gap-2"><Button type="submit" disabled={busy}>Save</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={closePanel}>Cancel</Button></div>
          </form>}
          {panel === "assign" && <>
            {linkToProduct && assignment === "link" && <Button type="button" disabled={busy} onClick={() => assignTo(linkToProduct.id)}>
              Confirm link to {linkToProduct.name}
            </Button>}
            <PhotoProductPicker selectedCount={targets.length} suggestedTerms={[]} categories={categoriesById} pendingFor={() => 0}
              disabled={busy} excludedProductId={assignment === "reassign" ? source?.productId : undefined}
              allowAlreadyLinked={assignment === "reassign"}
              attachmentCount={(product) => targets.filter(({ links }) => !links.some(({ productId }) => productId === product.id)).length}
              onAssign={(product) => assignTo(product.id)} />
          </>}
          {panel === "delete" && <>
            <p className="text-sm">Delete {targets.length === 1 ? targets[0].displayName : `${targets.length} images`} from the gallery and queue storage removal? This action cannot be undone.</p>
            <div className="flex gap-2"><Button type="button" variant="destructive" disabled={busy}
              onClick={() => void mutate({ action: "delete", ids: targets.map(({ id }) => id), confirmed: true }, "Images deleted from the gallery. Storage cleanup is queued.")}>Delete permanently</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={closePanel}>Cancel</Button></div>
          </>}
          {panel === "details" && currentImage && <>
            <Image src={currentImage.url} alt={currentImage.displayName} width={500} height={380} unoptimized className="max-h-80 w-full rounded-md bg-muted/40 object-contain" />
            <p className="break-all text-xs text-muted-foreground">Original filename · {currentImage.originalFilename}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => startRename([currentImage])}>Rename image</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => startAssignment([currentImage], "link")}>
                {currentImage.links.length ? "Link to another product" : "Link to product"}
              </Button>
              <a href={`${endpoint}/${currentImage.id}/download`} className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-medium text-primary underline">Download image</a>
              {!currentImage.links.length && <Button type="button" size="sm" variant="ghost"
                onClick={() => { setTargets([currentImage]); showPanel("delete"); }}>Delete permanently</Button>}
            </div>
            {currentLink && <>
              <label className="block text-sm">Product association
                <select value={currentLink.id} onChange={(event) => setSource(currentImage.links.find(({ id }) => event.target.value === id))}
                  className="mt-1 block min-h-10 w-full rounded-md border border-border bg-background px-3">
                  {currentImage.links.map((link) => <option key={link.id} value={link.id}>{link.name} · {link.sku}</option>)}
                </select>
              </label>
              <Link href={`/admin/products/${currentLink.productId}/edit#product-images`} className="text-sm text-primary underline">Open product gallery</Link>
              <input ref={replaceInput} type="file" accept={IMAGE_UPLOAD_ACCEPT} aria-label="Replacement image" hidden
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file && window.confirm(`Replace this photo for ${currentLink.name}?`)) uploadPhoto({ file, replacement: currentLink });
                }} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => startAssignment([currentImage], "reassign", currentLink)}>Reassign to another product</Button>
                <Button type="button" size="sm" variant="outline" disabled={busy || currentLink.primary} onClick={() =>
                  void perform(() => requestImageData(`/api/v1/admin/images/${currentLink.id}`, "Could not update primary image.",
                    imageJson("PATCH", { isPrimary: true })), "Primary image updated.", true)}>Set as primary image</Button>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => replaceInput.current?.click()}>Replace image</Button>
                <Button type="button" size="sm" variant="outline" disabled={busy || currentLink.order === 0} onClick={() => void move(currentLink, -1)}>Move earlier</Button>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void move(currentLink, 1)}>Move later</Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() =>
                  void mutate({ action: "unlink", ids: [currentImage.id], source: currentLink.productId }, "Image unlinked and kept in the gallery.", true)}>Unlink from product</Button>
              </div>
            </>}
          </>}
        </SheetContent>
      </Sheet>
      {folderPreviewOpen && <FolderMigrationPreview onClose={() => setFolderPreviewOpen(false)} />}
    </section>
  );
}
