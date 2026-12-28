// Orden de entrega digital (reemplaza al talonario de papel).

import { NOMBRE_ITEM } from "@/lib/panel";

/** 10413 → "0000-00010413", como en el talonario. */
export const numeroOrden = (n: number) => `0000-${String(n).padStart(8, "0")}`;

export const tituloOrden = (tipo: string) => (tipo === "retiro" ? "Orden de retiro" : "Orden de entrega");

/** Lo que queda en la orden cuando el chofer entrega sin nadie que firme. */
export const SIN_CLIENTE = "El cliente no estaba al momento de la entrega";

export type DatosOrden = { recibio: string; firma: string } | { sinFirma: string };

/** El enlace público que se manda al cliente (va con el código del pedido, como el seguimiento). */
export const rutaOrden = (codigo: string) => `/pedido/${codigo}/orden`;

/** "tu volquete" si es uno solo; si no, "tu pedido (2× Volquete + Obrador)". */
function loEntregado(items: { servicio: string; cantidad: number }[]) {
  const nombre = (servicio: string) => NOMBRE_ITEM[servicio] ?? servicio;
  const [unico] = items;
  if (items.length === 1 && unico.cantidad === 1 && ["volquete", "obrador", "bano"].includes(unico.servicio)) return `tu ${nombre(unico.servicio).toLowerCase()}`;
  return `tu pedido (${items.map((i) => `${i.cantidad > 1 ? `${i.cantidad}× ` : ""}${nombre(i.servicio)}`).join(" + ")})`;
}

/** Mensaje de WhatsApp para el cliente con el enlace a su remito y, si le quedó un volquete, dónde pedir el retiro. Un archivo no se puede adjuntar desde un enlace de WhatsApp. */
export const mensajeOrden = (base: string, p: { codigo: string; tipo: string; direccion: string; items: { servicio: string; cantidad: number }[] }, firmado: boolean) =>
  `¡Hola! ${p.tipo === "recambio" ? "Hicimos el recambio de" : "Entregamos"} ${loEntregado(p.items)} en ${p.direccion.trim()}. Tu remito${firmado ? " firmado" : ""}: ${base}${rutaOrden(p.codigo)}${
    p.tipo !== "retiro" && p.items.some((i) => i.servicio === "volquete") ? `\n\nCuando esté lleno, pedí el retiro acá (sin cargo): ${base}/pedido/${p.codigo}` : ""
  }`;

/** La relación con la orden llega como objeto o lista según cómo la infiera Supabase. */
export const numeroDe = (o: unknown): number | null => {
  const x = Array.isArray(o) ? o[0] : o;
  return x && typeof x === "object" && "numero" in x ? Number((x as { numero: number }).numero) : null;
};
