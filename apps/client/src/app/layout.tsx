import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Malalang Fast Food | Business Manager",
  description: "Manage chips sales, stock, expenses and profits.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-ZA">
      <body>{children}</body>
    </html>
  );
}
