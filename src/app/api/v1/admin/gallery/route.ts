import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import { galleryListInput, galleryMutation } from "@/features/images/gallery-contract";
import { listGallery, mutateGallery } from "@/features/images/gallery-service";
import { invalidatePublicCatalogue } from "@/features/storefront/catalogue-cache";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError, parseJsonBody } from "@/lib/api/route-handler";

export async function GET(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = galleryListInput.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Invalid gallery filter.", 400, NO_STORE_HEADERS);
  try {
    return apiSuccess(await listGallery(parsed.data), 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = galleryMutation.safeParse(await parseJsonBody(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid gallery action.", 400, NO_STORE_HEADERS);
  try {
    await mutateGallery(parsed.data, auth.profile.id);
    if (["link", "reassign", "unlink"].includes(parsed.data.action)) invalidatePublicCatalogue();
    return apiSuccess({ updated: true }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
