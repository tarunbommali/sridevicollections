import { apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { listPublicDeliveryZones } from "@/features/delivery/service";

export async function GET() {
  try {
    const zones = await listPublicDeliveryZones();
    return apiSuccess({ zones }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
