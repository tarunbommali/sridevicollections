import { apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { getAdminDashboardMetrics } from "@/features/analytics/service";

export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const metrics = await getAdminDashboardMetrics();
    return apiSuccess({ metrics }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
