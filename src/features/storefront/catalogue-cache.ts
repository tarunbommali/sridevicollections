import { revalidateTag } from "next/cache";

export const PUBLIC_CATALOGUE_TAG = "public-catalogue";

export function invalidatePublicCatalogue() {
  revalidateTag(PUBLIC_CATALOGUE_TAG, { expire: 0 });
}
