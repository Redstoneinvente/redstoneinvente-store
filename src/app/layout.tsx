import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { store } from "@/config/store";
import { CartProvider } from "@/components/cart";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { isTestEnv, paymentsMode, siteUrl, deployEnv } from "@/lib/env";
import { STATIC_PREVIEW } from "@/lib/base";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Redstoneinvente — Precision-cut vinyl skins for Sony Xperia", template: "%s · Redstoneinvente" },
  description: store.description,
  applicationName: "Redstoneinvente",
  openGraph: { siteName: "Redstoneinvente", type: "website", locale: "en_MU" },
  twitter: { card: "summary_large_image" },
  robots: isTestEnv() ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = { themeColor: "#e6e3dc", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Evaluate stock, environment and launch gates per request, never at build time.
  await connection();
  const test = isTestEnv();
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        {test && (
          <aside className="testbar" aria-label="Test mode">
            {STATIC_PREVIEW
              ? "Preview for review, not the live store. Test prices and draft copy. Cart totals, checkout and sign-ups need the store’s server and are off here."
              : `Test store (${deployEnv()}, payments: ${paymentsMode()}). Prices, stock and draft copy are placeholders. No real orders.`}
          </aside>
        )}
        <CartProvider>
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
