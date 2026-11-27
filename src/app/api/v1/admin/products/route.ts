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

  try {
    const products = await listAdminProducts({
      search: searchParams.get("search") ?? undefined,
      categoryId: searchParams.get("categoryId") ?? undefined,
      status: parsedStatus?.data,
    });
    return apiSuccess({ products }, 200, NO_STORE_HEADERS);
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
    return apiSuccess({ product }, 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
