import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Panel EKONO",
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
            <span className="font-display text-sm font-extrabold uppercase tracking-widest text-white/85">Panel</span>
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-6">{children}</div>
    </div>
  );
}
