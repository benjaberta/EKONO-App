"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/Logo";

const SECCIONES = [
  { href: "/chofer", texto: "Hoja" },
  { href: "/chofer/gasoil", texto: "Gasoil" },
  { href: "/chofer/avisos", texto: "Avisos" },
];

/** Encabezado con las secciones (como el panel) y la oficina siempre a mano. */
export default function Cabecera({ tel }: { tel: string }) {
  const ruta = usePathname();
  const conSesion = SECCIONES.some((s) => s.href === ruta); // en Ingresar y en la práctica no hay secciones
  return (
    <header className="bg-verde text-white">
      <div className="mx-auto max-w-xl px-4 pt-3">
        <div className="flex items-center justify-between gap-3 pb-3">
          <div className="flex items-center gap-3">
            <Logo className="h-9 w-auto" />
            <span className="font-display text-sm font-extrabold uppercase tracking-widest text-white/85">Chofer</span>
          </div>
          {tel && ruta !== "/chofer/practica" && (
            <a href={`tel:${tel}`} aria-label="Llamar a la oficina" className="whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-sm font-bold text-verde">
              📞 Oficina
            </a>
          )}
        </div>
        {conSesion && (
          <nav aria-label="Secciones" className="flex">
            {SECCIONES.map((s) => (
              <Link key={s.href} href={s.href} aria-current={s.href === ruta ? "page" : undefined} className={`flex-1 border-b-4 py-2.5 text-center font-bold ${s.href === ruta ? "border-white" : "border-transparent text-white/75"}`}>
                {s.texto}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
