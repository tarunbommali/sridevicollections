import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CategoryManager } from "@/features/categories/components/category-manager";
import { createCategorySchema, updateCategorySchema } from "@/features/categories/schemas";
import type { CategoryRow } from "@/features/categories/service";
import { compressImageForUpload } from "@/features/images/client-compress";

vi.mock("@/features/images/client-compress", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/features/images/client-compress")>(),
  compressImageForUpload: vi.fn(),
}));

const customImage = "https://res.cloudinary.com/example/image/upload/v123/category.png";
const category: CategoryRow = {
  id: "category-1",
  slug: "home-decor",
  name: "Home Decor",
  description: "Original description",
  display_order: 12,
  is_active: false,
  image_url: null,
  image_public_id: null,
  created_at: "2026-11-26T00:00:00Z",
  updated_at: "2026-11-26T00:00:00Z",
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function mockSave(saved: CategoryRow) {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: { category: saved } }) });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

it("shows a default placeholder and saves editable fields and a custom thumbnail", async () => {
  const saved = { ...category, name: "Decor", image_url: customImage, display_order: 2, description: "Updated description" };
  const fetch = mockSave(saved);
  render(<CategoryManager initialCategories={[category]} />);
  expect(screen.getByRole("img", { name: "Home Decor thumbnail" })).toHaveClass("object-cover", "object-center");
  fireEvent.click(screen.getByRole("button", { name: "Edit Home Decor" }));

  expect(screen.getByRole("img", { name: "Category thumbnail preview" })).toHaveAttribute("src", "/collection5_thumbnail.png");
  expect(screen.getByRole("img", { name: "Category thumbnail preview" })).toHaveClass("object-cover", "object-center");
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: saved.name } });
  fireEvent.change(screen.getByLabelText("Display Order"), { target: { value: saved.display_order } });
  fireEvent.change(screen.getByLabelText("Description (optional)"), { target: { value: saved.description } });
  fireEvent.change(screen.getByLabelText("Category thumbnail URL (optional)"), { target: { value: customImage } });
  expect(screen.getByRole("img", { name: "Category thumbnail preview" })).toHaveAttribute("src", customImage);
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

  await screen.findByRole("button", { name: "Edit Decor" });
  expect(screen.getByText("Inactive")).toBeVisible();
  expect(fetch).toHaveBeenCalledWith("/api/v1/admin/categories/category-1", expect.objectContaining({
    method: "PATCH",
    body: JSON.stringify({ name: saved.name, displayOrder: 2, description: saved.description, imageUrl: customImage }),
  }));
});

it("previews the current thumbnail and clears it when the admin restores the default", async () => {
  const fetch = mockSave(category);
  render(<CategoryManager initialCategories={[{ ...category, image_url: customImage }]} />);
  fireEvent.click(screen.getByRole("button", { name: "Edit Home Decor" }));
  expect(screen.getByRole("img", { name: "Category thumbnail preview" })).toHaveAttribute("src", customImage);

  fireEvent.click(screen.getByRole("button", { name: "Use default thumbnail" }));
  expect(screen.getByRole("img", { name: "Category thumbnail preview" })).toHaveAttribute("src", "/collection5_thumbnail.png");
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

  await screen.findByRole("button", { name: "Create Category" });
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toHaveProperty("imageUrl", null);
});

it("uses create defaults only on create and validates the thumbnail delivery origin on update", () => {
  expect(createCategorySchema.parse({ name: "Decor" })).toMatchObject({ displayOrder: 0, isActive: true });
  expect(updateCategorySchema.parse({ name: "Decor" })).toEqual({ name: "Decor" });
  expect(updateCategorySchema.parse({ isActive: false })).toEqual({ isActive: false });
  expect(updateCategorySchema.parse({ imageUrl: null })).toEqual({ imageUrl: null });
  expect(updateCategorySchema.safeParse({ imageUrl: "https://example.com/category.png" }).success).toBe(false);
  expect(updateCategorySchema.safeParse({ imageUrl: customImage }).success).toBe(true);
});

it("shows a generic placeholder for a category with no bundled image", () => {
  render(<CategoryManager initialCategories={[{ ...category, slug: "seasonal-gifts", name: "Seasonal Gifts" }]} />);
  fireEvent.click(screen.getByRole("button", { name: "Edit Seasonal Gifts" }));
  expect(screen.getByRole("img", { name: "Default category thumbnail" })).toBeVisible();
});

it("previews a selected image, uploads it only on save and releases the preview", async () => {
  const fetch = mockSave({ ...category, image_url: customImage });
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", Object.assign(class extends URL {}, {
    createObjectURL: () => "blob:thumbnail-preview",
    revokeObjectURL,
  }));
  const file = new File(["original"], "thumbnail.png", { type: "image/png" });
  vi.mocked(compressImageForUpload).mockResolvedValue({
    mimeType: "image/webp", blob: new Blob(["compressed"], { type: "image/webp" }), width: 10, height: 10,
  });
  render(<CategoryManager initialCategories={[category]} />);
  fireEvent.click(screen.getByRole("button", { name: "Edit Home Decor" }));
  fireEvent.change(screen.getByLabelText("Upload category thumbnail"), { target: { files: [file] } });

  expect(screen.getByRole("img", { name: "Category thumbnail preview" })).toHaveAttribute("src", "blob:thumbnail-preview");
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

  await screen.findByRole("button", { name: "Create Category" });
  expect(compressImageForUpload).toHaveBeenCalledWith(file);
  const form = fetch.mock.calls[0][1].body as FormData;
  expect(form.get("thumbnail")).toMatchObject({ name: "thumbnail.webp", type: "image/webp" });
  expect(JSON.parse(String(form.get("fields")))).toEqual({ name: category.name, displayOrder: 12, description: category.description });
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:thumbnail-preview");
});

it("shows a small thumbnail or placeholder image beside each category name in the table", () => {
  render(
    <CategoryManager
      initialCategories={[
        { ...category, id: "c1", name: "Custom Cat", slug: "custom-cat", image_url: customImage },
        { ...category, id: "c2", name: "Home Decor", slug: "home-decor", image_url: null },
        { ...category, id: "c3", name: "Seasonal Gifts", slug: "seasonal-gifts", image_url: null },
      ]}
    />,
  );

  expect(screen.getByRole("img", { name: "Custom Cat thumbnail" })).toHaveAttribute("src", customImage);
  expect(screen.getByRole("img", { name: "Home Decor thumbnail" })).toHaveAttribute("src", "/collection5_thumbnail.png");
  expect(screen.getByRole("img", { name: "Seasonal Gifts placeholder thumbnail" })).toBeVisible();
});
