import { invalidatePublicCatalogue } from "@/features/storefront/catalogue-cache";
import { apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import { readProductImport } from "@/features/imports/http";
import { runProductImport } from "@/features/imports/service";

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const { records, operationId } = await readProductImport(request, true);
    const result = await runProductImport(records, operationId, true).finally(invalidatePublicCatalogue);
    return apiSuccess(result, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
