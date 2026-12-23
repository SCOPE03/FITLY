import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "FiTLY — Your wardrobe, styled for today",
    template: "%s · FiTLY",
  },
  description:
    "FiTLY is your personal stylist. Upload the clothes you own, let AI read each piece, and get complete outfits made only from your wardrobe — for the weather, the occasion and your taste.",
  applicationName: "FiTLY",
  openGraph: {
    type: "website",
    siteName: "FiTLY",
    title: "FiTLY — Your wardrobe, styled for today",
    description:
      "Upload the clothes you own, let AI read each piece, and get complete outfits made only from your wardrobe — for the weather, the occasion and your taste.",
    images: [
      {
        url: "/hero.jpg",
        width: 1200,
        height: 630,
        alt: "FiTLY — Your wardrobe, styled for today",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "FiTLY — Your wardrobe, styled for today",
    description:
      "Upload the clothes you own, let AI read each piece, and get complete outfits made only from your wardrobe — for the weather, the occasion and your taste.",
    images: ["/hero.jpg"],
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#080808",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
