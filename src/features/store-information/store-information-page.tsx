import { StorefrontShell } from "@/components/layouts/storefront-shell";
import { getPublicStoreInfo } from "@/features/storefront/service";
import { AppError } from "@/lib/errors/app-error";
import type { StoreInformationKey } from "./content";
import { StoreInformationContent } from "./store-information-content";

export async function StoreInformationPage({ page }: { page: StoreInformationKey }) {
  const store = await getPublicStoreInfo().catch((error: unknown) => {
    if (error instanceof AppError && error.code === "DB_ERROR") return null;
    throw error;
  });

  return (
    <StorefrontShell location={store?.address}
      whatsappNumber={store?.whatsapp_number}
      contactNumber={store?.contact_number} openingHours={store?.opening_hours}>
      <StoreInformationContent page={page} phone={store?.contact_number} whatsapp={store?.whatsapp_number} />
    </StorefrontShell>
  );
}
