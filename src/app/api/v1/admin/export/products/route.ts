import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api/response";
import { handleAdminApiError } from "@/lib/api/route-handler";
import { NO_STORE_HEADERS, requireActiveAdminApi } from "@/features/auth/service";
import { exportAllProducts } from "@/features/exports/service";

export async function GET(request: Request) {
  const auth = await requireActiveAdminApi();
  if (!auth.ok) return auth.response;

  const format = z.enum(["csv", "xlsx"]).safeParse(new URL(request.url).searchParams.get("format") ?? "csv");
  if (!format.success) return apiError("VALIDATION_ERROR", "Choose csv or xlsx.", 400, NO_STORE_HEADERS);

  try {
    const content = await exportAllProducts(format.data);
    return new NextResponse(typeof content === "string" ? content : Buffer.from(content), {
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": format.data === "csv"
          ? "text/csv; charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="sridevi-products.${format.data}"`,
      },
    });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
