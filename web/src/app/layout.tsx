import type { Metadata, Viewport } from "next";
import { DM_Serif_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const display = DM_Serif_Display({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif-display",
  display: "swap",
});

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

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
    images: [{ url: "/hero.jpg", width: 1200, height: 630, alt: "FiTLY — Your wardrobe, styled for today" }],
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
  themeColor: "#eeedf8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
