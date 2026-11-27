import { apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { listInventoryItems } from "@/features/inventory/service";

export async function GET(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const lowStockOnly = searchParams.get("lowStock") === "true";
  const expiringOnly = searchParams.get("expiring") === "true";

  try {
    const items = await listInventoryItems({ lowStockOnly, expiringOnly });
    return apiSuccess({ items }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
