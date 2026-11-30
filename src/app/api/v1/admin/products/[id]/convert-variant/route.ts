import { invalidatePublicCatalogue } from "@/features/storefront/catalogue-cache";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError, parseJsonBody } from "@/lib/api/route-handler";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import {
  convertDraftToVariant,
  convertDraftToVariantSchema,
} from "@/features/products/merge-service";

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
  const parsed = convertDraftToVariantSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid variant conversion payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const result = await convertDraftToVariant(id, parsed.data);
    invalidatePublicCatalogue();
    return apiSuccess(result, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
