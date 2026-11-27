import { apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { listPublicCategories } from "@/features/storefront/service";

export async function GET() {
  try {
    const categories = await listPublicCategories();
    return apiSuccess({ categories }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
