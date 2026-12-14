import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Panel EKONO",
  // Uso interno: al compartir el enlace no tiene que verse como la app de pedidos.
  description: "Panel interno de EKONO: pedidos, precios, entregas y hojas de ruta. Acceso solo para el equipo.",
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "EKONO",
    url: "/panel",
    title: "Panel EKONO",
    description: "Panel interno de EKONO: pedidos, precios, entregas y hojas de ruta. Acceso solo para el equipo.",
  },
  robots: { index: false, follow: false },
  // Se instala como app aparte, que abre directo en la lista de pedidos.
  manifest: "/panel/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Panel EKONO", statusBarStyle: "default" },
  // Ícono propio (blanco con verde) para distinguirlo de la app de pedidos.
  icons: { icon: "/panel-icon-192.png", apple: "/panel-apple-icon.png" },
};

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <div className="min-h-dvh bg-[#f5f8f5]">
      <header className="bg-verde text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/panel" className="flex items-center gap-3">
            <Logo className="h-9 w-auto" />
            <span className="hidden font-display text-sm font-extrabold uppercase tracking-widest text-white/85 sm:inline">Panel</span>
          </Link>
          <nav aria-label="Secciones del panel" className="flex items-center gap-1 whitespace-nowrap text-sm font-semibold">
            <Link href="/panel" className="rounded-lg px-2 py-2 hover:bg-white/10 sm:px-3">Pedidos</Link>
            <Link href="/panel/rutas" className="rounded-lg px-2 py-2 hover:bg-white/10 sm:px-3">Hojas de ruta</Link>
            <Link href="/panel/flota" className="rounded-lg px-2 py-2 hover:bg-white/10 sm:px-3">Flota</Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-6">{children}</div>
    </div>
  );
}
