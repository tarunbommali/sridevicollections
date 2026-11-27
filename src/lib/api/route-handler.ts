import { apiError } from "@/lib/api/response";
import { isAppError } from "@/lib/errors/app-error";
import { NO_STORE_HEADERS } from "@/features/auth/service";

export function handleAdminApiError(error: unknown) {
  if (isAppError(error)) {
    return apiError(error.code, error.message, error.status, NO_STORE_HEADERS);
  }
  return apiError(
    "INTERNAL_ERROR",
    "An unexpected error occurred.",
    500,
    NO_STORE_HEADERS,
  );
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
