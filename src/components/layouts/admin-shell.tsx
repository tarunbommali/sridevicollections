import Image from "next/image";
import Link from "next/link";
import { LogOut, Store } from "lucide-react";
import mainLogo from "../../../public/main-logo.png";
import { signOutAdminAction } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { brand } from "@/lib/brand";
import {
  AdminMobileNavbar,
  AdminNavLinks,
  type AdminActivePath,
} from "./admin-nav";

interface AdminShellProps {
  adminName: string;
  adminEmail?: string | null;
  activePath: AdminActivePath;
  children: React.ReactNode;
}

export function AdminShell({
  adminName,
  adminEmail,
  activePath,
  children,
}: AdminShellProps) {
  const logoutForm = (
    <form action={signOutAdminAction}>
      <Button type="submit" variant="outline" className="w-full">
        <LogOut className="size-4" />
        Logout
      </Button>
    </form>
  );

  return (
    <div className="min-h-screen bg-background md:flex">
      <AdminMobileNavbar
        adminName={adminName}
        adminEmail={adminEmail}
        activePath={activePath}
        logoutForm={logoutForm}
      />

      <aside className="hidden w-64 shrink-0 flex-col justify-between gap-6 border-r border-border bg-card p-4 md:sticky md:top-0 md:flex md:h-dvh md:self-start md:overflow-y-auto">
        <div className="space-y-6">
          <Link
            href="/admin"
            prefetch={false}
            aria-label={`${brand.name} Admin Portal`}
            className="flex items-center gap-2.5"
          >
            <Image
              src={mainLogo}
              alt=""
              width={40}
              height={40}
              className="size-10 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <Image
                src="/sridevi-wordmark.svg"
                alt=""
                width={155}
                height={47}
                className="h-auto w-[140px]"
                unoptimized
              />
              <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                Admin Portal
              </p>
            </div>
          </Link>

          <AdminNavLinks activePath={activePath} />
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <div className="text-xs">
            <p className="font-semibold text-foreground">{adminName}</p>
            {adminEmail ? (
              <p className="truncate text-muted-foreground">{adminEmail}</p>
            ) : null}
          </div>
          <Link
            href="/"
            className="flex min-h-11 items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Store aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span>View Store</span>
          </Link>
          {logoutForm}
        </div>
      </aside>

      <div className="min-w-0 flex-1 px-4 py-4 sm:px-6 md:py-6 lg:px-8">{children}</div>
    </div>
  );
}
