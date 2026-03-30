import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Sans, Geist, Geist_Mono } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const fontLibroDisplay = Cormorant_Garamond({
  variable: "--font-libro-display",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const fontLibroUi = DM_Sans({
  variable: "--font-libro-ui",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Piense y Hágase Rico | ebook live",
  description: "Experiencia editorial con lectura, audiolibro, mentoría y workbook.",
};

export const viewport: Viewport = {
  themeColor: "#f5f5f5",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} ${fontLibroDisplay.variable} ${fontLibroUi.variable} h-full bg-neutral-100 text-neutral-900 antialiased`}
    >
      <body className="flex min-h-full flex-col bg-neutral-100 text-neutral-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
