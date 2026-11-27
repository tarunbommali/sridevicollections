import { z } from "zod";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import { announcementSchema } from "@/features/announcements/schema";
import { deleteAnnouncement, saveAnnouncement } from "@/features/announcements/service";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError, parseJsonBody } from "@/lib/api/route-handler";

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = z.object({ id: z.uuid().optional(), announcement: announcementSchema }).safeParse(await parseJsonBody(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.issues[0].message, 400, NO_STORE_HEADERS);
  try {
    const announcement = await saveAnnouncement(parsed.data.announcement, parsed.data.id);
    return apiSuccess({ announcement }, parsed.data.id ? 200 : 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return apiError("VALIDATION_ERROR", "Invalid announcement.", 400, NO_STORE_HEADERS);
  try {
    await deleteAnnouncement(id.data);
    return apiSuccess({ deleted: true }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
