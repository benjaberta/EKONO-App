import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import RegistrarSW from "@/components/RegistrarSW";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Títulos gruesos y anchos, como en las placas de Instagram.
const display = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["700", "800", "900"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "EKONO — Pedí tu volquete",
  description: "Pedí volquetes, tierra, obradores y baños químicos desde el celular.",
  applicationName: "EKONO",
  appleWebApp: { capable: true, title: "EKONO", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#14934b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${inter.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <RegistrarSW />
      </body>
    </html>
  );
}
