import type { Metadata } from "next";
import { Geist, Geist_Mono, Geist_Pixel } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const geistPixel = Geist_Pixel({ variable: "--font-geist-pixel", weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Petalbits",
  description: "A cozy pixel-art game about growing flowers and giving bouquets.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${geistPixel.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
