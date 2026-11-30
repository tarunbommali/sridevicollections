import { requireActiveAdmin } from "@/features/auth/service";
import { getAdminStoreSettings } from "@/features/settings/service";
import { listAdminCategories } from "@/features/categories/service";
import { createClient } from "@/lib/server";
import { readAllPages } from "@/lib/supabase/pagination";
import { storefront } from "@/config/storefront";
import { AdminShell } from "@/components/layouts/admin-shell";
import { AdminPageHeader } from "@/components/layouts/admin-page-header";
import { BrandingStudio } from "@/features/branding/components/branding-studio";
import { DEFAULT_STOREFRONT_URL } from "@/features/branding/constants";

export const instant = false;

export default async function AdminBrandingPage() {
  const { user, profile } = await requireActiveAdmin();
  const db = await createClient();
  const [settings, categories, products] = await Promise.all([
    getAdminStoreSettings().catch(() => null),
    listAdminCategories().catch(() => []),
    readAllPages((start, end) => db.from("products")
      .select("id,name,sku,category_id")
      .order("updated_at", { ascending: false })
      .order("id")
      .range(start, end), "Failed to load branding products.").catch(() => []),
  ]);

  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const websiteUrl =
    configuredAppUrl && !configuredAppUrl.includes("localhost")
      ? configuredAppUrl
      : DEFAULT_STOREFRONT_URL;

  const storeInfo = {
    storeName: settings?.store_name ?? "Sridevi Collections",
    websiteUrl,
    address: settings?.address ?? storefront.location.fullAddress,
    whatsappNumber: settings?.whatsapp_number ?? null,
    contactNumber: settings?.contact_number ?? null,
    openingHours: settings?.opening_hours ?? null,
  };

  return (
    <AdminShell
      adminName={profile.full_name}
      adminEmail={user.email}
      activePath="/admin/branding"
    >
      <div className="space-y-4">
        <AdminPageHeader
          title="Branding & Marketing"
          description="Create promotions, improve product images and manage brand assets."
          breadcrumbs={[{ label: "Home", href: "/admin" }, { label: "Branding" }]}
        />
        <BrandingStudio
          storeInfo={storeInfo}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          products={products}
        />
      </div>
    </AdminShell>
  );
}
