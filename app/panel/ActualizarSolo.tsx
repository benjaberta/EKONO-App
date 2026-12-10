"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const CADA_MS = 30_000;

/**
 * Mantiene la lista del panel al día: la vuelve a pedir cada 30 segundos mientras la
 * pestaña está a la vista, y enseguida al volver a ella. Pone los pedidos nuevos en el título.
 */
export default function ActualizarSolo({ nuevos }: { nuevos: number }) {
  const router = useRouter();

  useEffect(() => {
    const refrescar = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const t = setInterval(refrescar, CADA_MS);
    document.addEventListener("visibilitychange", refrescar);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", refrescar);
    };
  }, [router]);

  useEffect(() => {
    document.title = nuevos > 0 ? `(${nuevos}) Panel EKONO` : "Panel EKONO";
  }, [nuevos]);

  return null;
}
