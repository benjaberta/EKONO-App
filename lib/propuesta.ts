// Propuesta de otra fecha cuando no hay disponibilidad para la que pidió el cliente.
// Se usa en el panel, en la página del cliente y en el servidor.
import { type Horario, nombreHorario } from "@/lib/pedido";

export const HORARIO_VALIDO = (h: string): h is Horario => h === "todo" || h === "manana" || h === "tarde";

const diaSemana = (f: string) => {
  const [y, m, d] = f.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
};

/** Error de la fecha propuesta, o null si sirve (desde hoy, sin domingos, sábados solo a la mañana). */
export function errorFechaPropuesta(fecha: string, horario: string, hoy: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return "Elegí la fecha que le proponés.";
  if (fecha < hoy) return "La fecha no puede ser anterior a hoy.";
  if (diaSemana(fecha) === 0) return "Los domingos no hay entregas.";
  if (!HORARIO_VALIDO(horario)) return "Elegí el horario.";
  if (diaSemana(fecha) === 6 && horario !== "manana") return "Los sábados se entrega solo por la mañana.";
  return null;
}

/** "jueves 18 de diciembre, por la mañana" */
export function textoPropuesta(fecha: string, horario: string | null) {
  const [y, m, d] = fecha.split("-").map(Number);
  const dia = new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
  const h = horario && HORARIO_VALIDO(horario) ? nombreHorario(horario).toLowerCase() : "";
  return h ? `${dia}, ${h}` : dia;
}
