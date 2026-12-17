import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AnalyticsShell } from "@/components/AnalyticsShell";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Shake the World",
  description:
    "Vote together, shake the real internet, and watch the planet quake.",
  applicationName: "Shake the World",
  appleWebApp: {
    capable: true,
    title: "STW",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  /* favicon.ico, icon.png, apple-icon.png in app/ — Next file-based metadata */
};

export const viewport: Viewport = {
  themeColor: "#04050D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <AnalyticsShell>{children}</AnalyticsShell>
        <PwaRegister />
      </body>
    </html>
  );
}
