import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { createRevenueEntrySchema } from "@/features/revenue/schemas";
import {
  createRevenueEntry,
  listRevenueEntries,
} from "@/features/revenue/service";

export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const entries = await listRevenueEntries();
    return apiSuccess({ entries }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = createRevenueEntrySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid revenue entry payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const entry = await createRevenueEntry(parsed.data, auth.profile.id);
    return apiSuccess({ entry }, 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
