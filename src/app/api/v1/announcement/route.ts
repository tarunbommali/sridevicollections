import { apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { getPublicAnnouncement } from "@/features/announcements/service";

export async function GET() {
  try {
    return apiSuccess({ announcement: await getPublicAnnouncement() }, 200, { "Cache-Control": "no-store" });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
