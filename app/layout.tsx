import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CADIACI ERP",
  description: "Requisitions, inventory and purchasing",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}