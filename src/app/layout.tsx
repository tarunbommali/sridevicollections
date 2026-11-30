import { brand } from "@/lib/brand";
import { OfflineBanner } from "@/components/feedback/offline-banner";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = { viewportFit: "cover" };

export const metadata: Metadata = {
  title: `${brand.name} | Govindapuram, Srikakulam, Andhra Pradesh 532218`,
  applicationName: brand.shortName,
  icons: { icon: { url: "/store-icon-64.png", sizes: "64x64", type: "image/png" } },
  description:
    `Mobile-first local retail catalogue with WhatsApp ordering for ${brand.name}, 
    Govindapuram, Srikakulam, Andhra Pradesh 532218.`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-background text-foreground">
        <OfflineBanner />
        {children}
      </body>
    </html>
  );
}
