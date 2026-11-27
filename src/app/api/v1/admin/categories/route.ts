import { revalidateTag } from "next/cache";
import { PUBLIC_CATEGORIES_TAG } from "@/features/storefront/service";
import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { createCategorySchema } from "@/features/categories/schemas";
import {
  createAdminCategory,
  listAdminCategories,
} from "@/features/categories/service";

export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const categories = await listAdminCategories();
    return apiSuccess({ categories }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid category payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const category = await createAdminCategory(parsed.data);
    revalidateTag(PUBLIC_CATEGORIES_TAG, { expire: 0 });
    return apiSuccess({ category }, 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
