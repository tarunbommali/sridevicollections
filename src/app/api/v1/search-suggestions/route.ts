import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { listPublicSearchSuggestions } from "@/features/storefront/service";

const searchSchema = z.string().trim().min(1).max(120);

export async function GET(request: Request) {
  const search = searchSchema.safeParse(new URL(request.url).searchParams.get("search"));
  if (!search.success) return apiError("VALIDATION_ERROR", "Search must be between 1 and 120 characters.", 400);

  try {
    return apiSuccess(await listPublicSearchSuggestions(search.data), 200, {
      "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
    });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
