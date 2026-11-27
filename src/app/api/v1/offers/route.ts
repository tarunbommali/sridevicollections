import { apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { listPublicOffers } from "@/features/storefront/service";

export async function GET() {
  try {
    const offers = await listPublicOffers();
    return apiSuccess(offers, 200, { "Cache-Control": "no-store, max-age=0" });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
