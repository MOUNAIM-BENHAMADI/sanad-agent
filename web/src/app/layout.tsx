import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const notoArabic = Noto_Sans_Arabic({
  variable: "--font-noto-arabic",
  subsets: ["arabic", "latin"],
});

export const metadata: Metadata = {
  title: "مَدار — الأرض كما هي الآن",
  description: "مشهد مباشر لدوران الأرض، الضوء، الليل والغروب، متزامن مع توقيت جهازك.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#071421" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" className={`${geistSans.variable} ${geistMono.variable} ${notoArabic.variable} h-full antialiased bg-background`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
