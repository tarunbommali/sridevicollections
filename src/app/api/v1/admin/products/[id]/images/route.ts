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
import { registerProductImageSchema } from "@/features/images/schemas";
import {
  listProductImages,
  registerProductImage,
} from "@/features/images/service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const images = await listProductImages(id);
    return apiSuccess({ images }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await parseJsonBody(request);
  const parsed = registerProductImageSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid image registration payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const image = await registerProductImage({
      productId: id,
      adminId: auth.profile.id,
      ...parsed.data,
    });
    invalidatePublicCatalogue();
    return apiSuccess({ image }, 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
