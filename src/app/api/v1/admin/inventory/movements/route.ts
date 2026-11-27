import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { listStockMovements, listVariantHistory } from "@/features/inventory/service";

export async function GET(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const limit = Math.min(200, Math.max(1, Math.trunc(Number(searchParams.get("limit"))) || 50));
  const variantId = searchParams.get("variantId");
  const offset = Math.min(1_000_000, Math.max(0, Math.trunc(Number(searchParams.get("offset"))) || 0));
  if (variantId !== null && !z.uuid().safeParse(variantId).success) {
    return apiError("VALIDATION_ERROR", "Invalid variant ID.", 400, NO_STORE_HEADERS);
  }

  try {
    const movements = variantId ? await listVariantHistory(variantId, limit, offset) : await listStockMovements(limit);
    return apiSuccess({ movements }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
