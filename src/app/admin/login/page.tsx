import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveAdminSession } from "@/features/auth/service";
import { AdminLoginForm } from "@/features/auth/components/admin-login-form";

export const instant = false;

export default async function AdminLoginPage() {
  const session = await getActiveAdminSession();
  if (session.status === "authorized") {
    redirect("/admin");
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">
          Sridevi Collections
        </p>
        <h1 className="text-2xl font-bold text-foreground">Admin Login</h1>
        <p className="text-sm text-muted-foreground">
          Sign in with your provisioned administrator account.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
        <AdminLoginForm />
      </div>

      <Link
        href="/"
        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-white px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
      >
        Back to Storefront
      </Link>
    </main>
  );
}
