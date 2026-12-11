import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Tacet — the sound of silence, everywhere",
    template: "%s — Tacet",
  },
  description:
    "An atlas of rooms arranged by the sound of their silence. Listen to a room for twelve seconds and add it.",
  applicationName: "Tacet",
  openGraph: {
    title: "Tacet",
    description: "What silence sounds like, everywhere.",
    siteName: "Tacet",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Tacet", description: "What silence sounds like, everywhere." },
};

export const viewport: Viewport = {
  themeColor: "#0a0a09",
  colorScheme: "dark",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
