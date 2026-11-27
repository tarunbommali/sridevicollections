import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumb({ items }: { items: ReadonlyArray<{ label: ReactNode; href?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0 text-[12px] leading-5 text-muted-foreground md:text-[14px]">
      <ol className="flex min-h-11 min-w-0 items-center gap-1">
        {items.map(({ label, href }, index) => {
          const current = index === items.length - 1;
          return (
            <li key={index} className={`flex min-w-0 items-center gap-1 ${current ? "flex-1" : "max-w-[42%] shrink-0"}`}>
              {index > 0 && <ChevronRight aria-hidden="true" className="size-3 shrink-0" />}
              {current ? (
                <span aria-current="page" className="truncate font-medium text-foreground">{label}</span>
              ) : href ? (
                <Link href={href} className="flex min-h-11 min-w-6 items-center hover:text-foreground hover:underline">
                  <span className="truncate">{label}</span>
                </Link>
              ) : (
                <span className="truncate">{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
