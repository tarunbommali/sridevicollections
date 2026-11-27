import { z } from "zod";
import { AppError } from "@/lib/errors/app-error";
import { MAX_IMPORT_FILE_BYTES, parseSpreadsheetRows } from "./spreadsheet";

const confirmation = z.object({
  confirmed: z.literal("true"),
  operationId: z.uuid(),
});

export async function readProductImport(request: Request, commit: boolean) {
  const length = Number(request.headers.get("content-length"));
  if (length > MAX_IMPORT_FILE_BYTES + 65536) {
    throw new AppError("FILE_TOO_LARGE", "Import file exceeds the 10 MB limit.", 400);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Upload a CSV or Excel file as multipart form data.", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new AppError("VALIDATION_ERROR", "Upload a .csv or .xlsx file.", 400);
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new AppError("FILE_TOO_LARGE", "Import file exceeds the 10 MB limit.", 400);
  }

  let operationId: string = crypto.randomUUID();
  if (commit) {
    const parsed = confirmation.safeParse({
      confirmed: form.get("confirmed"),
      operationId: form.get("operationId"),
    });
    if (!parsed.success) {
      throw new AppError("CONFIRMATION_REQUIRED", "Preview and confirm the import before saving.", 400);
    }
    operationId = parsed.data.operationId;
  }
  const records = await parseSpreadsheetRows(await file.arrayBuffer(), file.name);
  return { records, operationId };
}
