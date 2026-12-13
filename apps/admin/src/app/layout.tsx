import type { Metadata } from "next";
import { AdminFrame } from "../components/admin-frame";
import "./globals.css";

export const metadata: Metadata = {
  title: "Malalang Fast Food | Admin",
  description: "Administration workspace for Malalang Fast Food.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-ZA">
      <body><AdminFrame>{children}</AdminFrame></body>
    </html>
  );
}
