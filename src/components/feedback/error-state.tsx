import Link from "next/link";
import type { ReactNode } from "react";
import { CircleAlert, PackageSearch } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorState({ title, description, action, missing }: {
  title: string;
  description: string;
  action: ReactNode;
  missing?: boolean;
}) {
  const Icon = missing ? PackageSearch : CircleAlert;
  return (
    <main className="mx-auto grid min-h-[60vh] max-w-lg place-items-center px-4 py-10 text-center">
      <div className="w-full rounded-xl border border-border bg-card px-6 py-10">
        <Icon aria-hidden="true" className="mx-auto mb-4 size-9 text-primary" />
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{description}</p>
        <div className="mt-5">{action}</div>
      </div>
    </main>
  );
}

export function MissingPage({ product }: { product?: boolean }) {
  return <ErrorState missing
    title={product ? "Product unavailable" : "Page not found"}
    description={product ? "This product is no longer available. Browse the shop to see what’s in stock." : "The page you’re looking for may have moved or been removed."}
    action={<Link href={product ? "/shop" : "/"} className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">{product ? "Browse products" : "Back to home"}</Link>}
  />;
}

export function UnexpectedError({ retry }: { retry: () => void }) {
  return <ErrorState title="Something went wrong"
    description="We couldn’t load this page. Please try again in a moment."
    action={<Button type="button" onClick={retry}>Try again</Button>}
  />;
}
