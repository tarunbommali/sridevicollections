import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { catalogueQuerySchema } from "@/features/storefront/schemas";
import { listPublicCatalogue } from "@/features/storefront/service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = Object.fromEntries(searchParams.entries());
  const parsed = catalogueQuerySchema.safeParse(rawQuery);

  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid catalogue query.",
      400,
    );
  }

  try {
    const result = await listPublicCatalogue(parsed.data);
    return apiSuccess(result, 200, { "Cache-Control": "no-store, max-age=0" });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
