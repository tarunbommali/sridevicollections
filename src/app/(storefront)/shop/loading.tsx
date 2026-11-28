import { Suspense } from "react";
import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { ShopLoadingBody } from "./shop-loading-body";

export default function ShopLoading() {
  return (
    <StorefrontShell showFooter={false}>
      <Suspense fallback={null}>
        <ShopLoadingBody />
      </Suspense>
    </StorefrontShell>
  );
}
