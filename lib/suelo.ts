import { type Estado, fechaCorta, pesos } from "@/lib/panel";

// Movimiento de suelo: gestión aparte, con sus propias etapas (se usa en cliente y servidor).

export type EtapaSuelo = "para_llamar" | "presupuestado" | "agendado" | "terminado" | "no_se_hizo";

/** `estado` es el que se guarda en el pedido para que el resto del sistema (cuentas, portal) lo entienda. */
export const ETAPAS_SUELO: { id: EtapaSuelo; titulo: string; corto: string; estado: Estado; color: string }[] = [
  { id: "para_llamar", titulo: "Para llamar", corto: "Para llamar", estado: "pendiente_de_aprobacion", color: "bg-amber-100 text-amber-900" },
  { id: "presupuestado", titulo: "Presupuestado", corto: "Presupuestados", estado: "pendiente_de_aprobacion", color: "bg-sky-100 text-sky-900" },
  { id: "agendado", titulo: "Trabajo agendado", corto: "Agendados", estado: "entrega_confirmada", color: "bg-emerald-100 text-emerald-900" },
  { id: "terminado", titulo: "Terminado", corto: "Terminados", estado: "entregado", color: "bg-zinc-200 text-zinc-800" },
  { id: "no_se_hizo", titulo: "No se hizo", corto: "No se hicieron", estado: "rechazado", color: "bg-red-100 text-red-900" },
];

/** Etapas que todavía necesitan algo de EKONO. */
export const SUELO_ABIERTAS: EtapaSuelo[] = ["para_llamar", "presupuestado", "agendado"];

export const esEtapaSuelo = (e: unknown): e is EtapaSuelo => ETAPAS_SUELO.some((x) => x.id === e);
export const etapaInfo = (e: string) => ETAPAS_SUELO.find((x) => x.id === e) ?? ETAPAS_SUELO[0];

/** Separa la descripción guardada ("Movimiento de suelo — Nivelación · 300 m² aprox. · comentario"). */
export function detalleSuelo(descripcion: string | null | undefined) {
  const [trabajo = "", superficie = "", ...resto] = (descripcion ?? "").replace(/^Movimiento de suelo — /, "").split(" · ");
  return { trabajo: trabajo || "Movimiento de suelo", superficie, comentario: resto.join(" · ") };
}

/** Mensaje de WhatsApp para el cliente, según la etapa. */
export function mensajeSuelo(p: { nombre: string; codigo: string; etapa: string; trabajo: string; total: number | null; fecha: string; urlCliente: string }) {
  const hola = `Hola ${p.nombre.trim().split(" ")[0]}`;
  const trabajo = p.trabajo.startsWith("Otro") ? "movimiento de suelo" : `movimiento de suelo (${p.trabajo.toLowerCase()})`;
  switch (p.etapa) {
    case "presupuestado":
      return `${hola}! Te escribimos de EKONO. El presupuesto por el trabajo de ${trabajo} es de ${pesos(p.total)}. ¿Te parece bien? Si estás de acuerdo, coordinamos el día.`;
    case "agendado":
      return `${hola}! Tu trabajo de ${trabajo} con EKONO quedó agendado para el ${fechaCorta(p.fecha)}. Total: ${pesos(p.total)}. Podés verlo acá: ${p.urlCliente}`;
    case "terminado":
      return `${hola}! Terminamos tu trabajo de ${trabajo}. ¡Gracias por elegir EKONO!`;
    case "no_se_hizo":
      return `${hola}, te escribimos de EKONO por tu consulta de ${trabajo} (${p.codigo}).`;
    default:
      return `${hola}! Te escribimos de EKONO por tu consulta de ${trabajo}. ¿Cuándo te queda bien que hablemos para coordinar el trabajo?`;
  }
}
