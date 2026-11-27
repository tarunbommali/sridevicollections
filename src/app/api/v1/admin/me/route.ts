import { apiSuccess } from "@/lib/api/response";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";

/**
 * Returns the authenticated active admin profile or 401/403.
 */
export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  return apiSuccess(
    {
      id: auth.profile.id,
      fullName: auth.profile.full_name,
      email: auth.user.email ?? null,
    },
    200,
    NO_STORE_HEADERS,
  );
}
