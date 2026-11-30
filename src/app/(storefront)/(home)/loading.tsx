import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { HomeHero } from "./home-hero";

export default function HomeLoading() {
  return <StorefrontShell showFooter={false}><HomeHero /></StorefrontShell>;
}
