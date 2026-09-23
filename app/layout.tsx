import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./design.css";

export const metadata: Metadata = {
  title: "Tripper",
  description: "Everything about your trip, in one place",
  manifest: "/manifest.json",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Tripper", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#FFFFFF",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Unbounded:wght@700;800&family=Figtree:wght@400;500;600;700&display=swap"
          // Fetched with CORS so the service worker can keep a readable copy
          // for offline, rather than an opaque one it can't check.
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
