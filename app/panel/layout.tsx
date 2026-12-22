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
      <header className="bg-verde text-white print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
          <Link href="/panel" className="flex items-center gap-3">
            <Logo className="h-9 w-auto" />
            <span className="hidden font-display text-sm font-extrabold uppercase tracking-widest text-white/85 sm:inline">Panel</span>
          </Link>
          <nav aria-label="Secciones del panel" className="-mx-1 flex w-full items-center justify-between whitespace-nowrap text-xs font-semibold sm:mx-0 sm:w-auto sm:justify-end sm:gap-1 sm:text-sm">
            <Link href="/panel" className="rounded-lg px-1 py-2 hover:bg-white/10 sm:px-3">Pedidos</Link>
            <Link href="/panel/rutas" className="rounded-lg px-1 py-2 hover:bg-white/10 sm:px-3"><span className="sm:hidden">Rutas</span><span className="hidden sm:inline">Hojas de ruta</span></Link>
            <Link href="/panel/obradores" className="rounded-lg px-1 py-2 hover:bg-white/10 sm:px-3">Obradores</Link>
            <Link href="/panel/empresas" className="rounded-lg px-1 py-2 hover:bg-white/10 sm:px-3">Empresas</Link>
            <Link href="/panel/precios" className="rounded-lg px-1 py-2 hover:bg-white/10 sm:px-3">Precios</Link>
            <Link href="/panel/flota" className="rounded-lg px-1 py-2 hover:bg-white/10 sm:px-3">Flota</Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-6">{children}</div>
    </div>
  );
}
