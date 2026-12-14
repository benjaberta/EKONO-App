import type { Metadata } from "next";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "EKONO Chofer",
  description: "Hoja de ruta del día para los choferes de EKONO.",
  robots: { index: false, follow: false },
  manifest: "/chofer/manifest.webmanifest",
  appleWebApp: { capable: true, title: "EKONO Chofer", statusBarStyle: "default" },
};

export default function ChoferLayout({ children }: LayoutProps<"/chofer">) {
  return (
    <div className="min-h-dvh bg-[#f5f8f5]">
      <header className="bg-verde text-white">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
          <Logo className="h-9 w-auto" />
          <span className="font-display text-sm font-extrabold uppercase tracking-widest text-white/85">Chofer</span>
        </div>
      </header>
      <div className="mx-auto max-w-xl px-4 py-5">{children}</div>
    </div>
  );
}
