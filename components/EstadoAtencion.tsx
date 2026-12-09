"use client";

import { useSyncExternalStore } from "react";
import { abiertoAhora } from "@/lib/empresa";

// Se recalcula cada minuto. En el servidor no se muestra nada (depende de la hora).
const suscribir = (cb: () => void) => {
  const t = setInterval(cb, 60_000);
  return () => clearInterval(t);
};

export default function EstadoAtencion({ oscuro = false }: { oscuro?: boolean }) {
  const abierto = useSyncExternalStore(suscribir, () => abiertoAhora(), () => null);
  if (abierto === null) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        abierto ? "bg-verde/15 text-verde" : oscuro ? "bg-white/10 text-white/80" : "bg-black/5 text-suave"
      } ${abierto && oscuro ? "text-verde-vivo" : ""}`}
    >
      <span className={`h-2 w-2 rounded-full ${abierto ? "bg-verde" : "bg-current opacity-50"}`} aria-hidden />
      {abierto ? "Atendiendo ahora" : "Fuera de horario"}
    </span>
  );
}
