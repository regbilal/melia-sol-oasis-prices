import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SOL Oasis Marrakech · Meliá prices",
  description: "Compare public and MeliáRewards teaser prices for SOL Oasis Marrakech (6883).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}