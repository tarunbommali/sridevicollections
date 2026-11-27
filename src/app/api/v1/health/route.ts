import { NextResponse } from "next/server";

/**
 * Baseline health check endpoint for Phase 1 Foundation.
 */
export async function GET() {
  return NextResponse.json(
    {
      success: true,
      data: {
        status: "ok",
        version: "v1",
      },
    },
    { status: 200 },
  );
}
