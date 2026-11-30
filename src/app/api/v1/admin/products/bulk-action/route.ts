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
import { bulkProductActionSchema } from "@/features/products/schemas";
import { transitionAdminProductStatus } from "@/features/products/service";

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = bulkProductActionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid bulk action payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const results: Array<{ id: string; ok: boolean; error?: string }> = [];
    for (const id of parsed.data.productIds) {
      try {
        await transitionAdminProductStatus(
          id,
          parsed.data.action,
          auth.profile.id,
        );
        results.push({ id, ok: true });
      } catch (err) {
        results.push({
          id,
          ok: false,
          error: err instanceof Error ? err.message : "Failed",
        });
      }
    }
    invalidatePublicCatalogue();
    return apiSuccess({ results }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
