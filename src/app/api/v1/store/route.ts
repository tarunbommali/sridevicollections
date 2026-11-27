import { apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { getPublicStoreInfo } from "@/features/storefront/service";

export async function GET() {
  try {
    const store = await getPublicStoreInfo();
    return apiSuccess({ store }, 200, { "Cache-Control": "no-store, max-age=0" });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
