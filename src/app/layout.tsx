import type { Metadata } from "next";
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
  return children;
}
