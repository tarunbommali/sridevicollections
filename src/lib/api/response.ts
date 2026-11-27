import { NextResponse } from "next/server";

export interface ApiSuccessBody<T> {
  success: true;
  data: T;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

/**
 * Returns a standardized JSON success response for /api/v1 endpoints.
 */
export function apiSuccess<T>(
  data: T,
  status = 200,
  headers?: HeadersInit,
): NextResponse<ApiSuccessBody<T>> {
  return NextResponse.json({ success: true, data }, { status, headers });
}

/**
 * Returns a standardized JSON error response without leaking stack traces.
 */
export function apiError(
  code: string,
  message: string,
  status: number,
  headers?: HeadersInit,
): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    {
      success: false,
      error: { code, message },
    },
    { status, headers },
  );
}
