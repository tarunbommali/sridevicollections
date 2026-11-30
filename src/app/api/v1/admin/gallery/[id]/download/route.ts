import { z } from "zod";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import { downloadGalleryImage } from "@/features/images/gallery-service";
import { apiError } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;
  const id = z.string().uuid().safeParse((await context.params).id);
  if (!id.success) return apiError("VALIDATION_ERROR", "Invalid image ID.", 400, NO_STORE_HEADERS);
  try {
    return await downloadGalleryImage(id.data);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
