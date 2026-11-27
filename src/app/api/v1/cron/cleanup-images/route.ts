import { parseServerEnv } from "@/config/env";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { NO_STORE_HEADERS } from "@/features/auth/service";
import { runImageCleanupBatch } from "@/features/images/service";

export async function POST(request: Request) {
  const env = parseServerEnv();
  const authHeader = request.headers.get("authorization");

  if (!env.CRON_SECRET || authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return apiError(
      "UNAUTHORIZED",
      "Valid cron secret required.",
      401,
      NO_STORE_HEADERS,
    );
  }

  try {
    const result = await runImageCleanupBatch();
    return apiSuccess(result, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
