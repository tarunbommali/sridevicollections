import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import { getAdminStoreSettings } from "@/features/settings/service";
import { fetchGoogleSheetCsv } from "@/features/imports/google-sheets";
import { parseSpreadsheetRows } from "@/features/imports/spreadsheet";
import { runProductImport } from "@/features/imports/service";

export async function POST() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const settings = await getAdminStoreSettings();
    if (!settings.google_sheets_import_url) {
      return apiError(
        "SHEET_NOT_CONFIGURED",
        "No Google Sheet is configured. Configure one in Settings or here first.",
        400,
        NO_STORE_HEADERS,
      );
    }

    const { buffer } = await fetchGoogleSheetCsv(settings.google_sheets_import_url);
    const records = await parseSpreadsheetRows(buffer, "google-sheet.csv");
    const operationId = randomUUID();
    const preview = await runProductImport(records, operationId, false);

    const fetchedAt = new Date().toISOString();
    const supabase = await createClient();
    await supabase
      .from("store_settings")
      .update({ google_sheets_last_fetched_at: fetchedAt })
      .eq("id", 1);

    return apiSuccess(
      {
        ...preview,
        batchRecords: records,
        fetchedAt,
      },
      200,
      NO_STORE_HEADERS,
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
