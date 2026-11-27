import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { createCouponSchema } from "@/features/coupons/schemas";
import {
  createAdminCoupon,
  listAdminCoupons,
} from "@/features/coupons/service";

export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const coupons = await listAdminCoupons();
    return apiSuccess({ coupons }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = createCouponSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid coupon payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const coupon = await createAdminCoupon(parsed.data, auth.profile.id);
    return apiSuccess({ coupon }, 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
