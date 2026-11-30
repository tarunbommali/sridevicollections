import { createHash, timingSafeEqual } from "node:crypto";
import { parseServerEnv } from "@/config/env";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { NO_STORE_HEADERS } from "@/features/auth/service";
import { runImageCleanupBatch } from "@/features/images/service";
import { syncManagedImageFolders } from "@/features/images/folder-service";

function isAuthorizedCronHeader(header: string | null, secret: string | undefined): boolean {
  if (!header || !secret) return false;
  const expected = createHash("sha256").update(`Bearer ${secret}`).digest();
  const actual = createHash("sha256").update(header).digest();
  return timingSafeEqual(actual, expected);
}

export async function POST(request: Request) {
  const env = parseServerEnv();
  const authHeader = request.headers.get("authorization");

  if (!isAuthorizedCronHeader(authHeader, env.CRON_SECRET)) {
    return apiError(
      "UNAUTHORIZED",
      "Valid cron secret required.",
      401,
      NO_STORE_HEADERS,
    );
  }

  try {
    const [cleanup, folderSync] = await Promise.all([runImageCleanupBatch(), syncManagedImageFolders()]);
    return apiSuccess({ ...cleanup, folderSync }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
