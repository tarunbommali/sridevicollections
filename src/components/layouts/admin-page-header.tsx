import type { ReactNode } from "react";
import { Breadcrumb } from "@/components/shared/breadcrumb";

interface AdminPageHeaderProps {
  title: string;
  description?: ReactNode;
  breadcrumbs: ReadonlyArray<{ label: string; href?: string }>;
  hideMobileBreadcrumb?: boolean;
}

export function AdminPageHeader({
  title,
  description,
  breadcrumbs,
  hideMobileBreadcrumb = false,
}: AdminPageHeaderProps) {
  return (
    <div>
      {!hideMobileBreadcrumb && (
        <div className="md:hidden">
          <Breadcrumb items={breadcrumbs} />
        </div>
      )}
      <h1 className="sr-only md:not-sr-only md:text-2xl md:font-bold md:text-foreground">
        {title}
      </h1>
      {description ? (
        <p className="hidden text-sm text-muted-foreground md:block">
          {description}
        </p>
      ) : null}
    </div>
  );
}
