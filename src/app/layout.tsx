import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

function resolveSiteUrl(): URL {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      return new URL(siteUrl);
    } catch {
      // Fallback below
    }
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return new URL(`https://${vercelUrl}`);
  }

  return new URL("http://localhost:3002");
}

const title = "GIFSnap — Twitter/X GIF to WhatsApp Sticker";
const description =
  "Turn public Twitter/X GIFs and short videos into WhatsApp-compliant animated stickers and looped MP4s.";

export const viewport: Viewport = {
  themeColor: "#090D0C",
};

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  title,
  description,
  openGraph: {
    title,
    description,
    type: "website",
    siteName: "GIFSnap",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full flex flex-col overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
