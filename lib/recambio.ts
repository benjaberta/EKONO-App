// Recambio (retirar el volquete lleno y dejar uno vacío) y retiro (solo llevárselo).
// Se piden desde la página del pedido, sobre un pedido con volquetes entregados.

import { feriado } from "@/lib/feriados";
import { diaSemana } from "@/lib/pedido";

export type TipoSeguimiento = "recambio" | "retiro";

export type SolicitudRecambio = {
  tipo: TipoSeguimiento;
  cantidad: number; // cuántos volquetes de ese pedido
  loAntesPosible: boolean;
  fecha: string; // yyyy-mm-dd, si no es "lo antes posible"
  comentario: string;
};

export const TIPOS_SEGUIMIENTO: { id: TipoSeguimiento; titulo: string; desc: string }[] = [
  { id: "retiro", titulo: "Retiro", desc: "Nos llevamos el volquete y listo. Sin cargo." },
  { id: "recambio", titulo: "Recambio", desc: "Retiramos el lleno y te dejamos uno vacío." },
];

export const nombreTipoPedido = (t: string) => (t === "recambio" ? "Recambio" : t === "retiro" ? "Retiro" : "Pedido");

/** Estados en los que un recambio o retiro todavía no se hizo. */
export const SEGUIMIENTO_ABIERTO = ["pendiente_de_aprobacion", "aprobado_pago_anticipado", "entrega_confirmada"];

/** Volquetes de un pedido (renglones "volquete"). */
export const volquetesDe = (items: { servicio: string; cantidad: number }[]) =>
  items.filter((i) => i.servicio === "volquete").reduce((n, i) => n + i.cantidad, 0);

/** "Volquete — Escombro" / "Recambio de volquete — Escombro" → "Escombro". */
export const cargaDe = (descripcion: string) => descripcion.split(" — ").slice(1).join(" — ") || "";

export function validarRecambio(s: SolicitudRecambio, max: number, hoy: string): string | null {
  if (s.tipo !== "recambio" && s.tipo !== "retiro") return "Elegí recambio o retiro.";
  if (!Number.isInteger(s.cantidad) || s.cantidad < 1 || s.cantidad > max) return "Elegí cuántos volquetes.";
  if (!s.loAntesPosible) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.fecha)) return "Elegí el día.";
    if (hoy && s.fecha < hoy) return "La fecha no puede ser anterior a hoy.";
    if (diaSemana(s.fecha) === 0) return "Los domingos no trabajamos. Elegí otro día.";
    if (feriado(s.fecha)) return `Ese día es feriado (${feriado(s.fecha)}). Elegí otro.`;
  }
  if (s.comentario.length > 500) return "El comentario es muy largo.";
  return null;
}
