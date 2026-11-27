// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn((_url, _key, options) => ({
    auth: { getUser: () => {
      options.cookies.setAll([
        { name: "sb-session", value: "refreshed", options: { httpOnly: true, path: "/" } },
      ], { "Cache-Control": "private, no-store", Pragma: "no-cache", Expires: "0" });
      return getUser();
    } },
  })),
}));

import { updateSession } from "@/lib/middleware";

describe("session middleware", () => {
  beforeEach(() => {
    getUser.mockReset();
    getUser.mockResolvedValue({ data: { user: null } });
  });

  it("preserves refreshed cookies when redirecting guests and drops unrelated query strings", async () => {
    const response = await updateSession(new NextRequest("https://store.example/admin/products?search=private"));
    expect(response.headers.get("location")).toBe("https://store.example/admin/login");
    expect(response.cookies.get("sb-session")?.value).toBe("refreshed");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("keeps SSR cache headers on public responses that refresh a session", async () => {
    const response = await updateSession(new NextRequest("https://store.example/shop"));
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("pragma")).toBe("no-cache");
    expect(response.headers.get("expires")).toBe("0");
  });

  it("allows the login page but protects paths sharing its prefix", async () => {
    const login = await updateSession(new NextRequest("https://store.example/admin/login"));
    expect(login.headers.get("location")).toBeNull();
    const other = await updateSession(new NextRequest("https://store.example/admin/login-extra"));
    expect(other.headers.get("location")).toBe("https://store.example/admin/login");
  });

  it("allows verified users through to the server-side admin membership guard", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "admin" } } });
    const response = await updateSession(new NextRequest("https://store.example/admin"));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
});
