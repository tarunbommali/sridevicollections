import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Admin pages need writable response cookies before Server Components render.
  // Admin API handlers verify authentication and can refresh their own cookies.
  matcher: ["/admin/:path*"],
};
