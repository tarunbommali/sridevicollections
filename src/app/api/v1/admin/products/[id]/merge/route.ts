import { invalidatePublicCatalogue } from "@/features/storefront/catalogue-cache";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError, parseJsonBody } from "@/lib/api/route-handler";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import { mergeDraftProduct, mergeDraftSchema } from "@/features/products/merge-service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return apiError("VALIDATION_ERROR", "Invalid product ID.", 400, NO_STORE_HEADERS);
  }

  const body = await parseJsonBody(request);
  const parsed = mergeDraftSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid merge payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const result = await mergeDraftProduct(id, parsed.data);
    invalidatePublicCatalogue();
    return apiSuccess(result, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
