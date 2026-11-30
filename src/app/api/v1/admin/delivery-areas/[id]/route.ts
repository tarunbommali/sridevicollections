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
import { updateDeliveryZoneSchema } from "@/features/settings/schemas";
import {
  deleteAdminDeliveryZone,
  updateAdminDeliveryZone,
} from "@/features/settings/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await parseJsonBody(request);
  const parsed = updateDeliveryZoneSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid delivery zone update.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const zone = await updateAdminDeliveryZone(id, parsed.data);
    revalidateTag(PUBLIC_DELIVERY_ZONES_TAG, { expire: 0 });
    return apiSuccess({ zone }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    await deleteAdminDeliveryZone(id);
    revalidateTag(PUBLIC_DELIVERY_ZONES_TAG, { expire: 0 });
    return apiSuccess({ deleted: true }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
