import type { Metadata } from "next";
import Cabecera from "./Cabecera";

export const metadata: Metadata = {
  title: "EKONO Chofer",
  description: "Tu hoja de ruta del día.",
  // Al compartir el enlace no tiene que verse como la app de pedidos.
  openGraph: { type: "website", locale: "es_AR", siteName: "EKONO", url: "/chofer", title: "EKONO Chofer", description: "Tu hoja de ruta del día." },
  robots: { index: false, follow: false },
  manifest: "/chofer/manifest.webmanifest",
  appleWebApp: { capable: true, title: "EKONO Chofer", statusBarStyle: "default" },
};

export default function ChoferLayout({ children }: LayoutProps<"/chofer">) {
  return (
    <div className="min-h-dvh bg-[#f5f8f5]">
      <Cabecera wapp={process.env.EKONO_WAPP ?? ""} />
      <div className="mx-auto max-w-xl px-4 py-5">{children}</div>
    </div>
  );
}
