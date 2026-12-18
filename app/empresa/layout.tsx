import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Mi cuenta · EKONO",
  description: "Resúmenes de cuenta, pedidos y servicios en obra de tu empresa.",
  robots: { index: false, follow: false },
};

export default function EmpresaLayout({ children }: LayoutProps<"/empresa">) {
  return (
    <div className="min-h-dvh bg-[#f5f8f5] print:bg-white">
      <header className="bg-verde text-white print:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/empresa" className="flex items-center gap-3">
            <Logo className="h-9 w-auto" />
            <span className="font-display text-sm font-extrabold uppercase tracking-widest text-white/85">Mi cuenta</span>
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-5 print:max-w-none print:p-0">{children}</div>
    </div>
  );
}
