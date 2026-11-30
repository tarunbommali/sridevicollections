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
import { putComboComponentsSchema } from "@/features/combos/schemas";
import {
  getComboComponents,
  replaceComboComponents,
} from "@/features/combos/service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const components = await getComboComponents(id);
    return apiSuccess({ components }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await parseJsonBody(request);
  const parsed = putComboComponentsSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid combo components payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const components = await replaceComboComponents(
      id,
      parsed.data.components,
    );
    invalidatePublicCatalogue();
    return apiSuccess({ components }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
