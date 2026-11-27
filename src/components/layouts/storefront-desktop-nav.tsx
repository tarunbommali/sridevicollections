"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { CartIconCount } from "@/features/cart/components/cart-icon-count";

export function StorefrontDesktopNav() {
  const pathname = usePathname();
  const { nav, shopping } = getDictionary(useLocale());
  const links = [
    { href: "/", label: nav.home, sectionActive: false },
    { href: "/shop", label: shopping.shop, sectionActive: pathname.startsWith("/products/") },
    { href: "/cart", label: nav.cart, sectionActive: pathname === "/checkout" },
  ];

  return (
    <nav aria-label="Storefront navigation" className="col-start-2 row-start-1 hidden items-center gap-5 md:flex lg:gap-7">
      {links.map(({ href, label, sectionActive }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : sectionActive ? "location" : undefined}
          className={`type-nav font-medium text-foreground transition-colors hover:text-primary aria-[current]:text-primary ${href === "/cart" ? "inline-flex items-center gap-2 whitespace-nowrap pr-1" : ""}`}
        >
          {label}
          {href === "/cart" && <CartIconCount />}
        </Link>
      ))}
    </nav>
  );
}
