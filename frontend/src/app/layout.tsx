import type { Metadata } from "next";
import { Playfair_Display, Josefin_Sans } from "next/font/google";
import "./globals.css";

const playfairDisplay = Playfair_Display({
  variable: "--font-heading",
  subsets: ["latin"],
});

const josefinSans = Josefin_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SafeHer AI - Predictive Analytics",
  description: "AI-powered predictive analytics for women's safety.",
};

import Navbar from "@/components/Navbar";
import AssistantPanel from "@/components/AssistantPanel";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${playfairDisplay.variable} ${josefinSans.variable}`}>
      <body>
        <Navbar />
        <main>{children}</main>
        <AssistantPanel />
      </body>
    </html>
  );
}
