import { revalidateTag } from "next/cache";
import { PUBLIC_DELIVERY_ZONES_TAG } from "@/features/delivery/service";
import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { deliveryZoneSchema } from "@/features/settings/schemas";
import {
  createAdminDeliveryZone,
  listAdminDeliveryZones,
} from "@/features/settings/service";

export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const zones = await listAdminDeliveryZones();
    return apiSuccess({ zones }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = deliveryZoneSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid delivery zone payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const zone = await createAdminDeliveryZone(parsed.data);
    revalidateTag(PUBLIC_DELIVERY_ZONES_TAG, { expire: 0 });
    return apiSuccess({ zone }, 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
