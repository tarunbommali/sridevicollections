// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminLoginSchema } from "@/features/auth/schemas";

const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();

vi.mock("@/lib/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: mockMaybeSingle,
          }),
        }),
      }),
    }),
  })),
}));

import { GET as getAdminMe } from "@/app/api/v1/admin/me/route";

describe("admin auth & API guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates admin login input", () => {
    expect(
      adminLoginSchema.safeParse({
        email: "bad-email",
        password: "secretpassword",
      }).success,
    ).toBe(false);

    expect(
      adminLoginSchema.safeParse({
        email: "admin@example.com",
        password: "short",
      }).success,
    ).toBe(false);

    expect(
      adminLoginSchema.safeParse({
        email: "admin@example.com",
        password: "strongpassword123",
      }).success,
    ).toBe(true);
  });

  it("returns 401 with no-store for unauthenticated guests (T01)", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    const response = await getAdminMe();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store, max-age=0");
    expect(body).toEqual({
      success: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Authentication required.",
      },
    });
  });

  it("returns 403 for inactive or non-admin users (T02)", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", email: "guest@example.com" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    const response = await getAdminMe();
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("no-store, max-age=0");
    expect(body).toEqual({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "Active admin access required.",
      },
    });
  });

  it("returns 200 with admin profile for active admin", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "admin-1", email: "owner@example.com" } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: {
        id: "admin-1",
        full_name: "Store Owner",
        is_active: true,
        created_at: "2026-11-26T00:00:00Z",
        updated_at: "2026-11-26T00:00:00Z",
      },
      error: null,
    });

    const response = await getAdminMe();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store, max-age=0");
    expect(body).toEqual({
      success: true,
      data: {
        id: "admin-1",
        fullName: "Store Owner",
        email: "owner@example.com",
      },
    });
  });
});
