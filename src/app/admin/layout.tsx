import { Suspense, type ReactNode } from "react";
import { getActiveAdminSession } from "@/features/auth/service";
import { GalleryUploadsProvider } from "@/features/images/components/gallery-uploads-provider";

async function AdminUploads({ children }: { children: ReactNode }) {
  const session = await getActiveAdminSession();
  if (session.status !== "authorized") return children;
  return <GalleryUploadsProvider key={session.user.id} ownerId={session.user.id}>{children}</GalleryUploadsProvider>;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense><AdminUploads>{children}</AdminUploads></Suspense>;
}
