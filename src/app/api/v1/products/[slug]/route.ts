import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { getPublicProductBySlug } from "@/features/storefront/service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  try {
    const product = await getPublicProductBySlug(slug);
    if (!product) {
      return apiError("NOT_FOUND", "Product not found.", 404);
    }
    return apiSuccess(
      { product },
      200,
      { "Cache-Control": "no-store, max-age=0" },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
