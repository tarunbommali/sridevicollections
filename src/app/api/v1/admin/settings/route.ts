import { revalidateTag } from "next/cache";
import { PUBLIC_STORE_INFO_TAG } from "@/features/storefront/service";
import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { updateStoreSettingsSchema } from "@/features/settings/schemas";
import {
  getAdminStoreSettings,
  updateAdminStoreSettings,
} from "@/features/settings/service";

export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const settings = await getAdminStoreSettings();
    return apiSuccess({ settings }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = updateStoreSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid store settings payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const settings = await updateAdminStoreSettings(
      parsed.data,
      auth.profile.id,
    );
    revalidateTag(PUBLIC_STORE_INFO_TAG, { expire: 0 });
    return apiSuccess({ settings }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
