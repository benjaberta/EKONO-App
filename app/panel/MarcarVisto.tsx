"use client";

import { useEffect } from "react";
import { marcarVisto } from "./actions";

/**
 * Al abrir un pedido nuevo, lo marca como visto. Se hace desde el navegador (y no al armar
 * la página) para que la vista previa de los enlaces no los marque sin que nadie los abra.
 */
export default function MarcarVisto({ id }: { id: string }) {
  useEffect(() => {
    marcarVisto(id).catch(() => {});
  }, [id]);
  return null;
}
