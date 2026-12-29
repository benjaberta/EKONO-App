import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import RegistrarSW from "@/components/RegistrarSW";
import { urlBase } from "@/lib/url";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Títulos gruesos y anchos, como en las placas de Instagram.
const display = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["700", "800", "900"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  metadataBase: new URL(urlBase()),
  title: "EKONO — Pedí tu servicio",
  description: "Soluciones integrales para la construcción: volquetes, obradores, baños químicos, tierra y movimiento de suelo. Hacé tu pedido online.",
  // Lo que se ve al compartir el enlace por WhatsApp, redes, etc.
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "EKONO",
    url: "/",
    title: "EKONO — Pedí tu servicio",
    description: "Soluciones integrales para la construcción: volquetes, obradores, baños químicos, tierra y movimiento de suelo. Hacé tu pedido online.",
  },
  applicationName: "EKONO",
  appleWebApp: { capable: true, title: "EKONO", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  // El ícono de la pestaña va acá y no en app/favicon.ico: ese se suma siempre y taparía los del panel y el chofer.
  icons: { icon: "/icon-192.png", apple: "/apple-icon.png" },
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
