import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "500", "600"] });
const display = Inter_Tight({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"] });

const DOMAIN = process.env.NEXT_PUBLIC_DOMAIN || "ballast.fi";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${DOMAIN}`),
  title: { default: "Ballast — the agent-run stock basket on Robinhood Chain", template: "%s · Ballast" },
  description: "One click buys a basket of tokenized US stocks. An agent rebalances it by public rules, and every decision is hashed and verifiable against Chainlink rounds on Robinhood Chain. Settled in USDG.",
  openGraph: { siteName: "Ballast", type: "website" },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#07080c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable} antialiased`}>
      <body className="min-h-screen bg-paper text-ink">{children}</body>
    </html>
  );
}
