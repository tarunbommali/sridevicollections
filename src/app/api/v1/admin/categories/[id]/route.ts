import { revalidateTag } from "next/cache";
import { PUBLIC_CATEGORIES_TAG } from "@/features/storefront/service";
import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { updateCategorySchema } from "@/features/categories/schemas";
import {
  deleteAdminCategory,
  updateAdminCategory,
} from "@/features/categories/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await parseJsonBody(request);
  const parsed = updateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid category update payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const category = await updateAdminCategory(id, parsed.data);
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
