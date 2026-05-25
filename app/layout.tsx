import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// TODO: Load P22 Mackinac Pro via next/font/local once Derick supplies the
// woff2 files. Tracked in branding/brand-tokens.md → "Open items".
// Example once available:
//   import localFont from "next/font/local";
//   const mackinac = localFont({
//     src: [{ path: "../public/fonts/MackinacPro-Book.woff2", weight: "400" }],
//     variable: "--font-mackinac",
//   });
// For now `--font-mackinac` is undefined; headings fall back via the @theme inline definition.

export const metadata: Metadata = {
  title: "Return to Real — Pre-Order",
  description: "Pre-order the Return to Real launch bundle.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      {/*
        suppressHydrationWarning here because some browser extensions
        (privacy, clipper, screen-recording, etc.) inject attributes into
        <body> before React hydrates. The extension's mutations are harmless
        but cause a noisy hydration mismatch warning in dev. This is the
        Next.js-documented fix for that scenario.
      */}
      <body
        className="min-h-full flex flex-col"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
