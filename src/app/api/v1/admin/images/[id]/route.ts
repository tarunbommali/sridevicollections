import { invalidatePublicCatalogue } from "@/features/storefront/catalogue-cache";
import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { updateProductImageSchema } from "@/features/images/schemas";
import {
  deleteProductImage,
  updateProductImage,
} from "@/features/images/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await parseJsonBody(request);
  const parsed = updateProductImageSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid image update payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const image = await updateProductImage(id, parsed.data);
    invalidatePublicCatalogue();
    return apiSuccess({ image }, 200, NO_STORE_HEADERS);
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
    await deleteProductImage(id);
    invalidatePublicCatalogue();
    return apiSuccess({ deleted: true }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
