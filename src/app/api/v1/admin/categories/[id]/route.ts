import { revalidateTag } from "next/cache";
import { z } from "zod";
import { PUBLIC_CATEGORIES_TAG } from "@/features/storefront/service";
import { apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { updateCategorySchema } from "@/features/categories/schemas";
import { MAX_PROCESSED_IMAGE_BYTES } from "@/lib/cloudinary/server";
import { AppError } from "@/lib/errors/app-error";
import {
  deleteAdminCategory,
  updateAdminCategory,
} from "@/features/categories/service";

async function readCategoryUpload(request: Request) {
  if (Number(request.headers.get("content-length")) > MAX_PROCESSED_IMAGE_BYTES + 65_536) {
    throw new AppError("IMAGE_TOO_LARGE", "Processed thumbnail must be 1 MB or smaller.", 413);
  }
  const form = await request.formData().catch(() => null);
  const thumbnails = form?.getAll("thumbnail");
  const fields = form?.get("fields");
  if (thumbnails?.length !== 1 || !(thumbnails[0] instanceof File) || typeof fields !== "string") {
    throw new AppError("VALIDATION_ERROR", "Provide one thumbnail and the category fields.", 400);
  }
  try {
    const body: unknown = JSON.parse(fields);
    return { body, thumbnail: thumbnails[0] };
  } catch {
    throw new AppError("VALIDATION_ERROR", "Category fields must be valid JSON.", 400);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const { body, thumbnail } = request.headers.get("content-type")?.startsWith("multipart/form-data")
      ? await readCategoryUpload(request)
      : { body: await parseJsonBody(request), thumbnail: undefined };
    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid category update payload.", 400);
    }
    if (thumbnail && (!z.uuid().safeParse(id).success || parsed.data.imageUrl !== undefined)) {
      throw new AppError("VALIDATION_ERROR", "Provide a valid category ID and choose either a thumbnail file or a URL.", 400);
    }

    const category = await updateAdminCategory(id, parsed.data, thumbnail);
    revalidateTag(PUBLIC_CATEGORIES_TAG, { expire: 0 });
    return apiSuccess({ category }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    await deleteAdminCategory(id);
    revalidateTag(PUBLIC_CATEGORIES_TAG, { expire: 0 });
    return apiSuccess({ deleted: true }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
