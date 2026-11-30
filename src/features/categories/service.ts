import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import { slugify } from "@/lib/validation/slug";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "@/features/categories/schemas";
import type { Database } from "@/types/database.types";
import { uploadCategoryThumbnail } from "./thumbnail-upload";

export type CategoryRow = Database["public"]["Tables"]["categories"]["Row"];

export async function listAdminCategories(): Promise<CategoryRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load categories.", 500);
  }
  return data ?? [];
}

export async function createAdminCategory(
  input: CreateCategoryInput,
): Promise<CategoryRow> {
  const supabase = await createClient();
  const slug = input.slug ? slugify(input.slug) : slugify(input.name);

  const { data, error } = await supabase
    .from("categories")
    .insert({
      name: input.name,
      slug,
      description: input.description ?? null,
      display_order: input.displayOrder,
      is_active: input.isActive,
    })
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      throw new AppError("CONFLICT", "A category with this slug already exists.", 409);
    }
    throw new AppError("DB_ERROR", "Failed to create category.", 500);
  }
  return data;
}

export async function updateAdminCategory(
  id: string,
  input: UpdateCategoryInput,
  thumbnail?: File,
): Promise<CategoryRow> {
  const supabase = await createClient();
  const patch: Database["public"]["Tables"]["categories"]["Update"] = {};

  if (input.name !== undefined) patch.name = input.name;
  if (input.slug !== undefined) patch.slug = slugify(input.slug);
  if (input.description !== undefined) patch.description = input.description;
  if (input.displayOrder !== undefined) patch.display_order = input.displayOrder;
  if (input.isActive !== undefined) patch.is_active = input.isActive;
  if (input.imageUrl !== undefined) {
    patch.image_url = input.imageUrl;
    patch.image_public_id = null;
  }
  if (thumbnail) {
    const { data: category, error } = await supabase
      .from("categories").select("slug").eq("id", id).maybeSingle();
    if (error) throw new AppError("DB_ERROR", "Failed to check the category.", 500);
    if (!category) throw new AppError("NOT_FOUND", "Category not found.", 404);
    const uploaded = await uploadCategoryThumbnail(patch.slug ?? category.slug, thumbnail);
    patch.image_url = uploaded.imageUrl;
    patch.image_public_id = uploaded.publicId;
  }

  const { data, error } = await supabase
    .from("categories")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      throw new AppError("CONFLICT", "A category with this slug already exists.", 409);
    }
    throw new AppError("DB_ERROR", "Failed to update category.", 500);
  }
  if (!data) {
    throw new AppError("NOT_FOUND", "Category not found.", 404);
  }
  return data;
}

export async function deleteAdminCategory(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("categories").delete().eq("id", id);

  if (error) {
    if (error.code === "23503") {
      throw new AppError(
        "CONFLICT",
        "Category has products assigned. Deactivate it instead.",
        409,
      );
    }
    throw new AppError("DB_ERROR", "Failed to delete category.", 500);
  }
}
