import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { IBM_Plex_Mono, IBM_Plex_Sans, Unbounded } from "next/font/google";
import ParticleField from "@/components/ParticleField";
import TopNav from "@/components/TopNav";
import { AppStateProvider } from "@/lib/state";
import { LangProvider } from "@/lib/i18n";
import "./globals.css";

const display = Unbounded({ variable: "--font-unbounded", subsets: ["latin"], weight: ["200", "300", "400", "500"], display: "swap" });
const sans = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"], display: "swap" });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"], display: "swap" });

export const metadata: Metadata = {
  title: "AirAware — household air pollution & equitable clean-cooking allocation",
  description:
    "Where household air pollution, vulnerability and clean-cooking access gaps intersect — and how equity-aware allocation changes who is reached. Built on WHO and World Bank open data.",
};

export const viewport: Viewport = { themeColor: "#0e0a08", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="antialiased">
        <LangProvider>
        <AppStateProvider>
          <Suspense fallback={null}>
            <ParticleField />
          </Suspense>
          <Suspense fallback={<div className="fixed inset-x-0 top-0 z-40 flex h-12 items-center px-4 font-display text-[15px] lowercase sm:px-6">air<span className="text-ember">·</span>aware</div>}>
            <TopNav />
          </Suspense>
          <main id="main">{children}</main>
        </AppStateProvider>
        </LangProvider>
      </body>
    </html>
  );
}
