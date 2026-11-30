import { z } from "zod";

const imageId = z.string().uuid();
export const galleryName = z.string().trim().min(1, "Enter an image name.").max(230)
  .refine((name) => !/[<>:"/\\|?*]/.test(name) && !/[\p{Cc}]/u.test(name) && !name.startsWith(".") && !name.endsWith("."),
    "Use a name without path characters, control characters, or a leading or trailing period.");
const ids = z.array(imageId).min(1).max(60);
export const galleryListInput = z.object({
  search: z.string().trim().max(120).default(""),
  status: z.enum(["all", "linked", "unassigned"]).default("all"),
  categoryId: imageId.optional(),
  productId: imageId.optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

export const galleryMutation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("rename"), names: z.array(z.object({ id: imageId, name: galleryName })).min(1).max(60)
    .refine((names) => new Set(names.map(({ id }) => id)).size === names.length, "Select each image once.") }),
  z.object({ action: z.literal("link"), ids, target: imageId }),
  z.object({ action: z.literal("reassign"), ids, source: imageId, target: imageId }),
  z.object({ action: z.literal("unlink"), ids, source: imageId }),
  z.object({ action: z.literal("delete"), ids, confirmed: z.literal(true) }),
  z.object({ action: z.literal("register"), sessionId: imageId }),
]);

export const galleryPageSize = 24;
export type GalleryMutation = z.infer<typeof galleryMutation>;
export type GalleryLink = { id: string; productId: string; name: string; sku: string; variantId: string | null; primary: boolean; order: number };
export type GalleryImage = { id: string; displayName: string; originalFilename: string; url: string; links: GalleryLink[] };
export type GalleryPage = { total: number; images: GalleryImage[]; counts?: { all: number; linked: number; unassigned: number } };

export function imageExtension(filename: string) {
  return filename.match(/\.[a-z0-9]{1,12}$/i)?.[0] ?? "";
}

export function imageBaseName(filename: string) {
  return filename.slice(0, filename.length - imageExtension(filename).length);
}

export function makeGalleryNames(images: GalleryImage[], base: string, mode: "individual" | "custom" | "product") {
  const sequences = new Map<string, number>();
  return images.map((image) => {
    const prefix = mode === "product"
      ? image.links.length === 1 ? image.links[0].name.normalize("NFKC").toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 220) : ""
      : base.trim();
    const number = (sequences.get(prefix) ?? 0) + 1;
    sequences.set(prefix, number);
    const name = prefix && mode !== "individual" ? `${prefix}-${String(number).padStart(2, "0")}` : prefix;
    return { id: image.id, name, previous: image.displayName, next: name + imageExtension(image.originalFilename) };
  });
}
