import { brand } from "@/lib/brand";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = { viewportFit: "cover" };

export const metadata: Metadata = {
  title: `${brand.name} | Govindapuram, Srikakulam, Andhra Pradesh 532218`,
  applicationName: brand.shortName,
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
        {children}
      </body>
    </html>
  );
}
