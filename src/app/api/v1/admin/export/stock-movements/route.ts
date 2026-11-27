import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/api/route-handler";
import {
  NO_STORE_HEADERS,
  requireActiveAdminApi,
} from "@/features/auth/service";
import { exportStockMovementsCsv } from "@/features/exports/service";

export async function GET() {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const csv = await exportStockMovementsCsv();
    return new NextResponse(csv, {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="slc-stock-movements.csv"',
      },
    });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
