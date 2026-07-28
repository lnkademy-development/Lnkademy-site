import type { Metadata } from "next";
import { HeaderClient } from "@/components/layout/header-client";
import { Footer } from "@/components/layout/footer";
import "./globals.css";

export const metadata: Metadata = {
  title: "LNKADEMY - Learn from the Best Instructors",
  description: "Bilingual EdTech marketplace connecting students with expert instructors in Egypt.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased flex flex-col min-h-screen">
        <HeaderClient />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
