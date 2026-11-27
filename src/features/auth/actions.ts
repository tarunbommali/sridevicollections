"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/server";
import { adminLoginSchema } from "@/features/auth/schemas";

export interface AdminLoginState {
  error?: string;
}

/**
 * Authenticates an admin with email/password and verifies active admin_profiles membership.
 */
export async function signInAdminAction(
  _prevState: AdminLoginState,
  formData: FormData,
): Promise<AdminLoginState> {
  const parsed = adminLoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid login credentials.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: "Invalid email or password." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("admin_profiles")
    .select("id, is_active")
    .eq("id", data.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    return { error: "Your account does not have active admin access." };
  }

  redirect("/admin");
}

/**
 * Signs out the current admin user and redirects to /admin/login.
 */
export async function signOutAdminAction(): Promise<never> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
