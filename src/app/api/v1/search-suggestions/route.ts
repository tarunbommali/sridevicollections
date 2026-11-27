import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { listPublicSearchSuggestions } from "@/features/storefront/service";

const searchSchema = z.string().trim().min(2).max(120);

export async function GET(request: Request) {
  const search = searchSchema.safeParse(new URL(request.url).searchParams.get("search"));
  if (!search.success) return apiError("VALIDATION_ERROR", "Search must be between 2 and 120 characters.", 400);

  try {
    return apiSuccess({ items: await listPublicSearchSuggestions(search.data) }, 200, { "Cache-Control": "no-store" });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
