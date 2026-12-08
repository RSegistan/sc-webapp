import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./globals.css";

const loversQuarrel = localFont({ src: "./fonts/lovers-quarrel.woff2", variable: "--font-lovers-quarrel", display: "swap", weight: "400" });
const luxuriousRoman = localFont({ src: "./fonts/luxurious-roman.woff2", variable: "--font-luxurious-roman", display: "swap", weight: "400" });

export const metadata: Metadata = {
  title: "Private invitation",
  description: "A private event invitation.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${loversQuarrel.variable} ${luxuriousRoman.variable}`}>
      <body>{children}</body>
    </html>
  );
}
