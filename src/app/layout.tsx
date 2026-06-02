import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import Footer from "@/components/Footer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,   // 법령 본문에서만 사용 → 초기 preload 불필요
});

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app'

export const metadata: Metadata = {
  title: "PH-Law — Philippine Laws, Cases & Issuances",
  description: "Search and analyze Philippine laws, executive orders, Supreme Court jurisprudence, administrative issuances, and LGU ordinances.",
  metadataBase: new URL(BASE_URL),
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "PH-Law",
  },
  formatDetection: { telephone: false },
  openGraph: {
    title: "PH-Law — Philippine Laws, Cases & Issuances",
    description: "Search and analyze Philippine laws, executive orders, Supreme Court jurisprudence, administrative issuances, and LGU ordinances.",
    url: BASE_URL,
    siteName: "PH-Law",
    locale: "en_PH",
    type: "website",
    images: [
      {
        url:    '/opengraph-image',
        width:  1200,
        height: 630,
        alt:    'PH-Law — Philippine Laws, Cases & Issuances',
      },
    ],
  },
  twitter: {
    card:        "summary_large_image",
    title:       "PH-Law — Philippine Laws, Cases & Issuances",
    description: "Search and analyze Philippine laws, cases & issuances.",
    images:      ['/opengraph-image'],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="theme-color" content="#1e3a5f" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
      </head>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {process.env.NEXT_PUBLIC_ADSENSE_CLIENT && (
          <Script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${process.env.NEXT_PUBLIC_ADSENSE_CLIENT}`}
            crossOrigin="anonymous"
            strategy="afterInteractive"
          />
        )}
        {children}
        <Footer />
      </body>
    </html>
  );
}
