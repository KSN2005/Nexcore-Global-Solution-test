import type { Metadata, Viewport } from "next";
import { Playfair_Display } from "next/font/google";
import "./globals.css";
import { COMPANY } from "@/config/site";
import { isPreviewDeployment } from "@/config/env";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(COMPANY.url),
    title: { default: "NexCore Global Solution | Accounting, compliance, technology and branding", template: "%s | NexCore Global Solution" },
    description: "NexCore brings accounting, taxation, compliance, technology, branding and AI-powered business solutions together. Everything your business needs. One global partner.",
    openGraph: { type: "website", siteName: COMPANY.brand, locale: "en_IN", images: ["/assets/logo/nexcore-stacked-on-ivory.svg"] },
    alternates: { canonical: "/" },
    ...(isPreviewDeployment() ? { robots: { index: false, follow: false } } : {}),
  };
}
export const viewport: Viewport = { themeColor: "#3C4A2A" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN" className={playfair.variable}><body id="top">{children}</body></html>;
}
