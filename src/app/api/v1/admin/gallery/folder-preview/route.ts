import { z } from "zod";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import { previewLegacyImageFolders } from "@/features/images/folder-service";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";

export async function GET(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;
  const { searchParams } = new URL(request.url);
  const page = z.coerce.number().int().min(1).max(100_000).safeParse(searchParams.get("page") ?? 1);
  if (!page.success) return apiError("VALIDATION_ERROR", "Invalid preview page.", 400, NO_STORE_HEADERS);
  try {
    return apiSuccess(await previewLegacyImageFolders(page.data, searchParams.get("verify") === "1"), 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
