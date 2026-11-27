import { apiSuccess } from "@/lib/api/response";
import { createPublicClient } from "@/lib/server";

export async function GET() {
  try {
    const { data: offer } = await createPublicClient()
      .from("public_website_share_offer").select("*").maybeSingle();
    return apiSuccess({ offer }, 200, { "Cache-Control": "no-store" });
  } catch {
    return apiSuccess({ offer: null }, 200, { "Cache-Control": "no-store" });
  }
}
