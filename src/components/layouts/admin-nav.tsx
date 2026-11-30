"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  Boxes,
  FolderTree,
  LayoutDashboard,
  Menu,
  Package,
  Palette,
  Settings,
  Store,
  Tag,
} from "lucide-react";
import mobileLogo from "../../../public/main-logo-mobile.png";
import { brand } from "@/lib/brand";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export type AdminActivePath =
  | "/admin"
  | "/admin/products"
  | "/admin/inventory"
  | "/admin/categories"
  | "/admin/offers"
  | "/admin/branding"
  | "/admin/settings";

export const ADMIN_NAV_ITEMS: ReadonlyArray<{
  href: AdminActivePath;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/offers", label: "Offers", icon: Tag },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/branding", label: "Branding", icon: Palette },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminNavLinks({
  activePath,
  onNavigate,
  ariaLabel = "Admin navigation",
}: {
  activePath: AdminActivePath;
  onNavigate?: () => void;
  ariaLabel?: string;
}) {
  return (
    <nav aria-label={ariaLabel} className="space-y-1">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activePath === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
              isActive
                ? "bg-accent font-semibold text-primary"
                : "text-foreground hover:bg-muted"
            }`}
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminMobileNavbar({
  adminName,
  adminEmail,
  activePath,
  logoutForm,
}: {
  adminName: string;
  adminEmail?: string | null;
  activePath: AdminActivePath;
  logoutForm: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-card backdrop-blur md:hidden">
        <div className="flex h-16 items-center justify-between gap-3 px-4">
          <Link
            href="/admin"
            prefetch={false}
            aria-label={`${brand.name} Admin Portal`}
            className="inline-flex min-h-11 min-w-0 items-center gap-2"
          >
            <Image
              src={mobileLogo}
              alt=""
              width={36}
              height={44}
              className="h-11 w-9 shrink-0 object-contain"
            />
            <Image
              src="/sridevi-wordmark.svg"
              alt=""
              width={180}
              height={55}
              className="h-auto w-[145px] shrink-0"
              unoptimized
            />
          </Link>

          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open admin menu"
            aria-expanded={open}
            className="grid size-11 shrink-0 place-items-center rounded-md text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Menu aria-hidden="true" className="size-6" />
          </button>
        </div>
      </header>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="justify-between gap-4">
          <div className="space-y-4">
            <SheetHeader>
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                {brand.name}
              </p>
              <SheetTitle>Admin Portal</SheetTitle>
            </SheetHeader>

            <AdminNavLinks
              activePath={activePath}
              onNavigate={() => setOpen(false)}
              ariaLabel="Mobile admin navigation"
            />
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
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Store aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <span>View Store</span>
            </Link>
            {logoutForm}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
