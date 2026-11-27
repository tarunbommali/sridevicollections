import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/server";
import { apiError } from "@/lib/api/response";
import type { Database } from "@/types/database.types";

type AdminProfile = Database["public"]["Tables"]["admin_profiles"]["Row"];

export type AdminAuthResult =
  | { status: "unauthenticated" }
  | { status: "forbidden"; user: User }
  | { status: "authorized"; user: User; profile: AdminProfile };

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
} as const;

/**
 * Verifies Supabase user authentication and active admin_profiles membership.
 * Uses getUser() rather than getSession() so token validity is verified with Auth.
 */
export async function getActiveAdminSession(): Promise<AdminAuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { status: "unauthenticated" };
  }

  const { data: profile, error: profileError } = await supabase
    .from("admin_profiles")
    .select("id, full_name, is_active, created_at, updated_at")
    .eq("id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (profileError || !profile) {
    return { status: "forbidden", user };
  }

  return { status: "authorized", user, profile };
}

/**
 * Guards server-rendered admin pages, redirecting guests/inactive users to /admin/login.
 */
export async function requireActiveAdmin(): Promise<{
  user: User;
  profile: AdminProfile;
}> {
  const result = await getActiveAdminSession();
  if (result.status !== "authorized") {
    redirect("/admin/login");
  }
  return { user: result.user, profile: result.profile };
}

/**
 * Guards /api/v1/admin/* route handlers with 401 (guest) and 403 (inactive/non-admin).
 */
export async function requireActiveAdminApi() {
  const result = await getActiveAdminSession();
  if (result.status === "unauthenticated") {
    return {
      ok: false as const,
      response: apiError(
        "UNAUTHENTICATED",
        "Authentication required.",
        401,
        NO_STORE_HEADERS,
      ),
    };
  }
  if (result.status === "forbidden") {
    return {
      ok: false as const,
      response: apiError(
        "FORBIDDEN",
        "Active admin access required.",
        403,
        NO_STORE_HEADERS,
      ),
    };
  }
  return {
    ok: true as const,
    user: result.user,
    profile: result.profile,
  };
}
