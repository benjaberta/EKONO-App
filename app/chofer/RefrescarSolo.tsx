"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Trae los cambios de la oficina cada 30 segundos mientras la app está a la vista, y al volver a ella. */
export default function RefrescarSolo() {
  const router = useRouter();
  useEffect(() => {
    const tic = () => document.visibilityState === "visible" && router.refresh();
    const id = setInterval(tic, 30_000);
    document.addEventListener("visibilitychange", tic);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tic);
    };
  }, [router]);
  return null;
}
