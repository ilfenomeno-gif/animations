import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ExperienceProvider } from "@/store/experience";
import { PersistentShell } from "@/components/PersistentShell";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Aura Nexus — Esperienza Olografica Interattiva",
  description:
    "Shell persistente con tre bandiere, Skeletal Tracking nel browser, poteri olografici e gate di teletrasporto gestuale.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Suspense fallback={<div className="min-h-screen bg-[#04060d]" />}>
          <ExperienceProvider>
            <PersistentShell>{children}</PersistentShell>
          </ExperienceProvider>
        </Suspense>
      </body>
    </html>
  );
}
