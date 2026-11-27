import type { Metadata } from "next";
import { StoreInformationPage } from "@/features/store-information/store-information-page";
import { brand } from "@/lib/brand";

export const instant = false;
export const metadata: Metadata = {
  title: `Delivery, Returns & Refunds | ${brand.name}`,
  robots: { index: false, follow: true },
};

export default function Page() {
  return <StoreInformationPage page="deliveryReturns" />;
}
