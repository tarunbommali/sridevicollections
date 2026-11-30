import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProductGallery } from "@/features/images/components/product-gallery";
import { GalleryUploadsProvider } from "@/features/images/components/gallery-uploads-provider";
import { imageExtension, makeGalleryNames, type GalleryImage, type GalleryMutation } from "@/features/images/gallery-contract";

const uploadImage = vi.hoisted(() => vi.fn());
vi.mock("@/features/images/product-image-upload", async (original) => ({
  ...await original<typeof import("@/features/images/product-image-upload")>(),
  hashImageFile: async (file: File) => file.name,
  uploadProductImage: uploadImage,
}));

const base = "https://res.cloudinary.com/demo/image/upload/v1/";

function setupGallery() {
  const images: GalleryImage[] = [
    { id: "linked", originalFilename: "IMG_001.JPG", displayName: "IMG_001.JPG", url: base + "linked.jpg",
      links: [{ id: "relation", productId: "tote", name: "Velvet Scrunchie", sku: "SLC-001", variantId: null, primary: true, order: 0 }] },
    { id: "loose", originalFilename: "IMG_002.png", displayName: "IMG_002.png", url: base + "loose.png", links: [] },
  ];
  const requests = vi.fn(async (input: string, init?: RequestInit) => {
    if (input.startsWith("/api/v1/admin/products?")) {
      return Response.json({ success: true, data: { products: [
        { id: "tote", name: "Velvet Scrunchie", sku: "SLC-001", status: "published", gallery_images: [] },
      ] } });
    }
    if (input.includes("/folder-preview")) {
      const verified = input.includes("verify=1");
      return Response.json({ success: true, data: { total: 1, pageSize: 12, rows: [{
        id: "legacy", displayName: "legacy.jpg", publicId: "legacy/path/image", url: base + "legacy.jpg",
        target: "sridevi-collections/products/bags", current: verified ? "legacy/path" : null,
        delivery: verified ? "available" : "not_checked",
      }] } });
    }
    if (init?.method === "POST") {
      const payload: GalleryMutation = JSON.parse(String(init.body));
      if (payload.action === "rename") for (const { id, name } of payload.names) {
        const item = images.find((entry) => entry.id === id)!;
        item.displayName = name + imageExtension(item.originalFilename);
      }
      return Response.json({ success: true, data: { updated: true } });
    }
    const url = new URL(input, "http://localhost");
    const search = url.searchParams.get("search")!.toLowerCase();
    const matched = images.filter(({ displayName }) => displayName.toLowerCase().includes(search));
    return Response.json({ success: true, data: { images: matched, total: matched.length } });
  });
  vi.stubGlobal("fetch", requests);
  const gallery = <ProductGallery categories={[]} onChanged={vi.fn(async () => {})} />;
  const admin = (page: React.ReactNode) => <GalleryUploadsProvider ownerId="test-admin">{page}</GalleryUploadsProvider>;
  const { rerender } = render(admin(gallery));
  return { images, requests, navigate: (page: React.ReactNode) => rerender(admin(page)) };
}

afterEach(() => { vi.unstubAllGlobals(); uploadImage.mockReset(); });

it.each([
  { linked: false, folder: false },
  { linked: true, folder: false },
  { linked: false, folder: true },
  { linked: true, folder: true },
])("uploads multiple gallery photos (linked: $linked, folder: $folder)", async ({ linked, folder }) => {
  const { requests } = setupGallery();
  uploadImage.mockResolvedValueOnce({ sessionId: "first-session" }).mockResolvedValueOnce({ sessionId: "second-session" });
  const files = ["first.png", "second.png"].map((name) => new File(["photo"], name, { type: "image/png" }));
  const picker = screen.getByLabelText(folder ? "Upload a folder to Product Gallery" : "Upload to Product Gallery");
  const openPicker = vi.spyOn(picker, "click");
  await screen.findByText("2 images");
  fireEvent.click(screen.getByRole("button", { name: folder ? "Select folder" : "Select images" }));
  expect(openPicker).toHaveBeenCalledOnce();
  if (folder) {
    expect(picker).toHaveAttribute("webkitdirectory");
    files.push(new File(["notes"], "notes.txt", { type: "text/plain" }));
  }
  fireEvent.change(picker, { target: { files } });
  const dialog = screen.getByRole("dialog", { name: "Upload photos" });
  expect(within(dialog).getByText("2 photos ready to upload.")).toBeVisible();
  if (folder) expect(within(dialog).getByText(/1 file was skipped/)).toBeVisible();
  if (linked) {
    fireEvent.click(await within(dialog).findByRole("radio", { name: /Velvet Scrunchie/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Upload and link photos" }));
  } else {
    fireEvent.click(within(dialog).getByRole("button", { name: "Upload as unassigned" }));
  }
  expect(screen.queryByRole("dialog", { name: "Upload photos" })).toBeNull();
  expect(await screen.findByText("2 of 2 completed · 100%")).toBeVisible();
  expect(uploadImage.mock.calls.map(([productId]) => productId)).toEqual(Array(2).fill(linked ? "tote" : undefined));
  const mutations = requests.mock.calls.filter(([, init]) => init?.method === "POST");
  expect(mutations.map(([url]) => url)).toEqual(Array(2).fill(linked ? "/api/v1/admin/products/tote/images" : "/api/v1/admin/gallery"));
  expect(mutations.map(([, init]) => JSON.parse(String(init?.body)))).toEqual(["first-session", "second-session"]
    .map((sessionId) => linked ? { sessionId } : { action: "register", sessionId }));
});

it("keeps the upload manager running after navigating away from the gallery", async () => {
  const { navigate } = setupGallery();
  let finish!: () => void;
  uploadImage.mockImplementation(() => new Promise((resolve) => {
    finish = () => resolve({ sessionId: "background-session" });
  }));
  const photo = new File(["photo"], "background.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Upload to Product Gallery"), { target: { files: [photo] } });
  fireEvent.click(screen.getByRole("button", { name: "Upload as unassigned" }));
  const manager = screen.getByRole("complementary", { name: "Photo uploads" });
  await waitFor(() => expect(uploadImage).toHaveBeenCalledOnce());
  fireEvent.click(within(manager).getByRole("button", { name: "Minimize" }));
  navigate(<h1>Inventory</h1>);
  expect(screen.getByRole("heading", { name: "Inventory" })).toBeVisible();
  expect(within(manager).getByRole("button", { name: "Expand" })).toBeVisible();
  finish();
  expect(await within(manager).findByText("1 of 1 completed · 100%")).toBeVisible();
});

it("previews legacy targets and checks existing URLs without sending a mutation", async () => {
  const { requests } = setupGallery();
  fireEvent.click(screen.getByRole("button", { name: "Folder migration preview" }));
  const panel = screen.getByRole("dialog", { name: "Folder migration preview" });
  expect(await within(panel).findByText(/Proposed folder.*sridevi-collections\/products\/bags/)).toBeVisible();
  fireEvent.click(within(panel).getByRole("button", { name: "Check current folders and URLs" }));
  expect(await within(panel).findByText(/Delivery URL.*available/)).toBeVisible();
  expect(within(panel).getByText(/Current folder.*legacy\/path/)).toBeVisible();
  expect(requests.mock.calls.every(([, init]) => init?.method !== "POST")).toBe(true);
});

it("numbers product-based names per product while preserving original extensions", () => {
  const link = { id: "a", productId: "p", name: "Velvet Scrunchie", sku: "SLC-001", variantId: null, primary: false, order: 0 };
  const images = ["IMG_001.JPG", "IMG_002.png", "IMG_003.webp"].map((originalFilename, index) => ({
    id: String(index), url: base + originalFilename, originalFilename, displayName: originalFilename,
    links: [index === 2 ? { ...link, name: "Pearl Hair Clip" } : link],
  }));
  expect(makeGalleryNames(images, "", "product").map(({ next }) => next)).toEqual([
    "velvet-scrunchie-01.JPG", "velvet-scrunchie-02.png", "pearl-hair-clip-01.webp",
  ]);
});

it("renames a linked image through metadata only and makes the new name searchable", async () => {
  const { requests, images } = setupGallery();
  const preview = await screen.findByRole("button", { name: "Preview IMG_001.JPG" });
  fireEvent.click(preview);
  let panel = screen.getByRole("dialog");
  expect(within(panel).getByRole("link", { name: "Download image" })).toHaveAttribute("href", "/api/v1/admin/gallery/linked/download");
  fireEvent.click(within(panel).getByRole("button", { name: "Rename image" }));
  panel = screen.getByRole("dialog", { name: "Rename image" });
  const input = within(panel).getByLabelText("Image name");
  expect(input).toHaveValue("IMG_001");
  expect(within(panel).getByText(".JPG")).toBeVisible();
  fireEvent.change(input, { target: { value: "renamed-cover" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Image renamed.")).toBeVisible();
  fireEvent.change(screen.getByRole("searchbox", { name: "Search gallery" }), { target: { value: "renamed-cover" } });
  expect(await screen.findByRole("button", { name: "Preview renamed-cover.JPG" })).toBeVisible();
  expect(images[0]).toMatchObject({ originalFilename: "IMG_001.JPG", url: base + "linked.jpg", links: [{ id: "relation" }] });
  const mutations = requests.mock.calls.filter(([, init]) => init?.method === "POST");
  expect(mutations).toHaveLength(1);
  expect(mutations[0][0]).toBe("/api/v1/admin/gallery");
  expect(JSON.parse(String(mutations[0][1]?.body))).toEqual({ action: "rename", names: [{ id: "linked", name: "renamed-cover" }] });
});

it("previews numbered names for linked and unassigned images and validates invalid characters", async () => {
  setupGallery();
  fireEvent.click(await screen.findByRole("checkbox", { name: "Select page" }));
  fireEvent.click(screen.getByRole("button", { name: "Rename selected" }));
  const panel = screen.getByRole("dialog", { name: "Rename selected images" });
  expect(within(panel).getByRole("option", { name: "Rename using product name" })).toBeDisabled();
  fireEvent.change(within(panel).getByLabelText("Base name"), { target: { value: "bad/name" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Save" }));
  expect(within(panel).getByRole("alert")).toHaveTextContent("Enter a valid name for each image.");
  fireEvent.change(within(panel).getByLabelText("Base name"), { target: { value: "velvet-scrunchie" } });
  expect(within(panel).getByText("velvet-scrunchie-01.JPG")).toBeVisible();
  expect(within(panel).getByText("velvet-scrunchie-02.png")).toBeVisible();
  fireEvent.click(within(panel).getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("button", { name: "Preview velvet-scrunchie-02.png" })).toBeVisible();
});
