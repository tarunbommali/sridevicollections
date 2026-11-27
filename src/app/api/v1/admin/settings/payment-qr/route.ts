import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { setPaymentQrSchema } from "@/features/settings/schemas";
import {
  clearPaymentQr,
  getAuthenticatedPaymentQr,
  replacePaymentQr,
} from "@/features/settings/service";

export async function GET(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const qr = await getAuthenticatedPaymentQr();
    if (new URL(request.url).searchParams.has("download")) {
      if (!qr.url) return apiError("NOT_FOUND", "No payment QR is configured.", 404, NO_STORE_HEADERS);
      return new Response(null, { status: 303, headers: { ...NO_STORE_HEADERS, Location: qr.url } });
    }
    return apiSuccess(qr, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = setPaymentQrSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid payment QR payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const settings = await replacePaymentQr(parsed.data, auth.profile.id);
    return apiSuccess({ settings }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    await clearPaymentQr();
    return apiSuccess({ removed: true }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
