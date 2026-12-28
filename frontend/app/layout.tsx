import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Unbounded } from "next/font/google";
import ParticleField from "@/components/ParticleField";
import TopNav from "@/components/TopNav";
import { AppStateProvider } from "@/lib/state";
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
        <AppStateProvider>
          <ParticleField />
          <TopNav />
          <main id="main">{children}</main>
        </AppStateProvider>
      </body>
    </html>
  );
}
