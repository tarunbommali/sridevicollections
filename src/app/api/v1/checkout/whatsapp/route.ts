import { apiError, apiSuccess } from "@/lib/api/response";
import { checkRateLimit } from "@/lib/api/rate-limit";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import { NO_STORE_HEADERS } from "@/features/auth/service";
import { checkoutWhatsappSchema } from "@/features/checkout/schemas";
import { createWhatsappCheckout } from "@/features/checkout/service";

export async function POST(request: Request) {
  const limit = checkRateLimit(request, {
    keyPrefix: "checkout-whatsapp",
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return limit.response;

  const body = await parseJsonBody(request);
  const parsed = checkoutWhatsappSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid checkout payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const result = await createWhatsappCheckout(parsed.data);
    return apiSuccess(result, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
