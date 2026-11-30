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
import { createDiscountSchema } from "@/features/discounts/schemas";
import {
  createAdminDiscount,
  listAdminDiscounts,
} from "@/features/discounts/service";

export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const discounts = await listAdminDiscounts();
    return apiSuccess({ discounts }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = createDiscountSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid discount payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const discount = await createAdminDiscount(parsed.data, auth.profile.id);
    invalidatePublicCatalogue();
    return apiSuccess({ discount }, 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
