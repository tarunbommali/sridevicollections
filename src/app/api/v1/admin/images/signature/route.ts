import { apiError, apiSuccess } from "@/lib/api/response";
import {
  handleAdminApiError,
  parseJsonBody,
} from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { createUploadSignatureSchema } from "@/features/images/schemas";
import { createSignedUploadSession } from "@/features/images/service";

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = createUploadSignatureSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid upload signature request.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const session = await createSignedUploadSession({
      adminId: auth.profile.id,
      productId: parsed.data.productId,
      purpose: parsed.data.purpose,
      originalFilename: parsed.data.originalFilename,
      sourceHash: parsed.data.sourceHash,
      replaceImageId: parsed.data.replaceImageId,
    });
    return apiSuccess(session, 201, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
