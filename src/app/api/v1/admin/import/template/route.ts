import { NextResponse } from "next/server";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { buildImportTemplateXlsx } from "@/features/imports/spreadsheet";

export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const bytes = await buildImportTemplateXlsx();
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="slc-import-template.xlsx"',
    },
  });
}
