import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Closet Stylist",
  description: "Upload your clothes and let AI style outfits from them.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-50 antialiased">{children}</body>
    </html>
  );
}
