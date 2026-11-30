import { invalidatePublicCatalogue } from "@/features/storefront/catalogue-cache";
import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import {
  createProductSchema,
  productStatusSchema,
} from "@/features/products/schemas";
import {
  createAdminProduct,
  listAdminProducts,
  listAdminProductsPage,
} from "@/features/products/service";

export async function GET(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");
  const parsedStatus = statusParam
    ? productStatusSchema.safeParse(statusParam)
    : null;

  if (parsedStatus && !parsedStatus.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Invalid product status filter.",
      400,
      NO_STORE_HEADERS,
    );
  }

  const pageParam = searchParams.get("page");
  const pageSizeParam = searchParams.get("pageSize");

  try {
    if (pageParam || pageSizeParam) {
      const result = await listAdminProductsPage({
        search: searchParams.get("search") ?? undefined,
        categoryId: searchParams.get("categoryId") ?? undefined,
        status: parsedStatus?.data,
        page: pageParam ? Number(pageParam) || 1 : 1,
        pageSize: pageSizeParam ? Number(pageSizeParam) || 25 : 25,
        includeGalleryCount: searchParams.get("galleryCounts") === "1",
      });
      return apiSuccess(result, 200, NO_STORE_HEADERS);
    }

    const products = await listAdminProducts({
      search: searchParams.get("search") ?? undefined,
      categoryId: searchParams.get("categoryId") ?? undefined,
      status: parsedStatus?.data,
    });
    return apiSuccess({ products, total: products.length }, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid product payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const product = await createAdminProduct(parsed.data, auth.profile.id);
    invalidatePublicCatalogue();
    return apiSuccess({ product }, 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
