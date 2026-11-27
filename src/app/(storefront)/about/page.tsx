import type { Metadata } from "next";
import { StoreInformationPage } from "@/features/store-information/store-information-page";
import { brand } from "@/lib/brand";

export const instant = false;
export const metadata: Metadata = {
  title: `About Us | ${brand.name}`,
};

export default function Page() {
  return <StoreInformationPage page="about" />;
}
