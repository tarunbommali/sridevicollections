import Link from "next/link";
import {
  LayoutDashboard,
  Package,
  Boxes,
  FolderTree,
  Tag,
  Palette,
  Settings,
  LogOut,
} from "lucide-react";
import { signOutAdminAction } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";

interface AdminShellProps {
  adminName: string;
  adminEmail?: string | null;
  activePath:
    | "/admin"
    | "/admin/products"
    | "/admin/inventory"
    | "/admin/categories"
    | "/admin/offers"
    | "/admin/branding"
    | "/admin/settings";
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/offers", label: "Offers", icon: Tag },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/branding", label: "Branding", icon: Palette },
  { href: "/admin/settings", label: "Settings", icon: Settings },
] as const;

export function AdminShell({
  adminName,
  adminEmail,
  activePath,
  children,
}: AdminShellProps) {
  return (
    <div className="min-h-screen bg-background pb-20 md:flex md:pb-0">
      <aside className="hidden w-64 shrink-0 flex-col justify-between gap-6 border-r border-border bg-card p-4 md:sticky md:top-0 md:flex md:h-dvh md:self-start md:overflow-y-auto">
        <div className="space-y-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-primary">
              Sridevi Collections
            </p>
            <p className="mt-1 text-base font-bold text-foreground">
              Admin Portal
            </p>
          </div>

          <nav aria-label="Admin navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-accent text-primary"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  <Icon className="size-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <div className="text-xs">
            <p className="font-semibold text-foreground">{adminName}</p>
            {adminEmail ? (
              <p className="truncate text-muted-foreground">{adminEmail}</p>
            ) : null}
          </div>
          <form action={signOutAdminAction}>
            <Button type="submit" variant="outline" className="w-full">
              <LogOut className="size-4" />
              Sign out
            </Button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</div>

      <nav
        aria-label="Mobile admin navigation"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-card md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePath === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
