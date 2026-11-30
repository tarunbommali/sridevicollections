import { invalidatePublicCatalogue } from "@/features/storefront/catalogue-cache";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError, parseJsonBody } from "@/lib/api/route-handler";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import { IMPORT_BATCH_SIZE } from "@/features/imports/spreadsheet";
import {
  deriveBatchOperationId,
  runProductImport,
} from "@/features/imports/service";

const batchImportSchema = z.object({
  operationId: z.uuid(),
  batchIndex: z.number().int().min(0),
  confirmed: z.literal(true),
  rows: z
    .array(
      z.object({
        rowNumber: z.number().int().positive(),
        values: z.record(z.string(), z.string()),
        errors: z.array(z.string()),
      }),
    )
    .min(1)
    .max(IMPORT_BATCH_SIZE),
});

export async function POST(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  const parsed = batchImportSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid import batch payload.",
      400,
      NO_STORE_HEADERS,
    );
  }

  try {
    const batchOperationId = deriveBatchOperationId(
      parsed.data.operationId,
      parsed.data.batchIndex,
    );
    const result = await runProductImport(parsed.data.rows, batchOperationId, true).finally(invalidatePublicCatalogue);
    return apiSuccess(
      {
        ...result,
        batchIndex: parsed.data.batchIndex,
      },
      200,
      NO_STORE_HEADERS,
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
