import { invalidatePublicCatalogue } from "@/features/storefront/catalogue-cache";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError, parseJsonBody } from "@/lib/api/route-handler";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import {
  commitJsonProducts,
  jsonCommitItemSchema,
  previewJsonProducts,
} from "@/features/imports/json-import";

const requestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("preview"),
    jsonText: z.string().min(1, "Paste JSON before validating."),
  }),
  z.object({
    mode: z.literal("commit"),
    operationId: z.string().uuid("Invalid operation ID."),
    items: z.array(jsonCommitItemSchema).min(1).max(5000),
  }),
]);

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid JSON import request.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    if (parsed.data.mode === "preview") {
      const preview = await previewJsonProducts(parsed.data.jsonText);
      return apiSuccess(
        {
          operationId: randomUUID(),
          ...preview,
        },
        200,
        NO_STORE_HEADERS,
      );
    }

    const result = await commitJsonProducts(parsed.data.items, parsed.data.operationId).finally(invalidatePublicCatalogue);
    return apiSuccess(result, 200, NO_STORE_HEADERS);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
