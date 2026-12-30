// Estados y textos del panel (se usa en cliente y servidor).

export type Estado =
  | "pendiente_de_aprobacion"
  | "aprobado_pago_anticipado"
  | "entrega_confirmada"
  | "entregado"
  | "retirado"
  | "rechazado";

export const ESTADOS: { id: Estado; titulo: string; corto: string; color: string }[] = [
  { id: "pendiente_de_aprobacion", titulo: "Pendiente de aprobación", corto: "Pendientes", color: "bg-amber-100 text-amber-900" },
  { id: "aprobado_pago_anticipado", titulo: "Aprobado · espera pago", corto: "Esperan pago", color: "bg-sky-100 text-sky-900" },
  { id: "entrega_confirmada", titulo: "Entrega confirmada", corto: "A entregar", color: "bg-emerald-100 text-emerald-900" },
  { id: "entregado", titulo: "Entregado", corto: "Entregados", color: "bg-zinc-200 text-zinc-800" },
  { id: "retirado", titulo: "Retirado", corto: "Retirados", color: "bg-stone-100 text-stone-600" },
  { id: "rechazado", titulo: "Rechazado", corto: "Rechazados", color: "bg-red-100 text-red-900" },
];

export const estadoInfo = (e: string) => ESTADOS.find((x) => x.id === e) ?? ESTADOS[0];
export const esEstado = (e: string | undefined): e is Estado => !!e && ESTADOS.some((x) => x.id === e);

export const NOMBRE_ITEM: Record<string, string> = {
  volquete: "Volquete",
  obrador: "Obrador",
  tierra_negra: "Tierra negra",
  tierra_colorada: "Tierra colorada",
  tierra_mezcla: "Tierra mezcla",
  bano: "Baño químico",
  movimiento_suelo: "Movimiento de suelo",
  retiro_volquete: "Retiro de volquete",
};

/** Ítems que se presupuestan como un trabajo completo (precio total, no por unidad). */
export const PRECIO_TOTAL = new Set(["movimiento_suelo"]);

/** Color de recambios y retiros, el mismo en la lista de pedidos y en las hojas de ruta. */
export const COLOR_ACCION: Record<string, string> = {
  nuevo: "bg-emerald-100 text-emerald-900",
  recambio: "bg-sky-100 text-sky-900",
  retiro: "bg-amber-100 text-amber-900",
};

/** "Volquete + 2× Obrador". En un retiro, solo "Volquete": la etiqueta ya dice que es un retiro. */
export const tituloItems = (items: { servicio: string; cantidad: number }[]) =>
  items.map((i) => `${cantidadItem(i.cantidad)}${i.servicio === "retiro_volquete" ? "Volquete" : (NOMBRE_ITEM[i.servicio] ?? i.servicio)}`).join(" + ");

/** Lo que sigue al servicio en su descripción: "Escombro", "3 meses", "10 m³". */
export const detalleItems = (items: { descripcion: string | null }[]) =>
  items.map((i) => i.descripcion?.split(" — ").slice(1).join(" — ")).filter(Boolean).join(" · ");

/** "2× " delante del nombre cuando hay más de uno. */
export const cantidadItem = (cantidad: number) => (cantidad > 1 ? `${cantidad}× ` : "");

export const NOMBRE_PAGO: Record<string, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  cuenta_corriente: "Cuenta corriente",
};

/** Por dónde entró el pedido. */
export const NOMBRE_ORIGEN: Record<string, string> = { web: "App", whatsapp: "WhatsApp", telefono: "Teléfono", presencial: "En persona" };

export const NOMBRE_HORARIO: Record<string, string> = { todo: "Todo el día", manana: "Mañana", tarde: "Tarde" };

export const pesos = (n: number | null | undefined) =>
  n == null ? "—" : new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);

export const fechaCorta = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });
};

/** Días enteros desde una fecha (para "en obra hace N días"). Se calcula en cada pedido al panel. */
export const diasDesde = (iso: string | null | undefined) =>
  iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)) : null;

/** Número argentino del cliente → formato de wa.me (549 + característica + número). */
export function waCliente(n: string) {
  let d = n.replace(/\D/g, "").replace(/^0/, "");
  if (d.startsWith("54")) return d;
  if (d.length === 12 && d.slice(4, 6) === "15") d = d.slice(0, 4) + d.slice(6); // saca el 15
  return "549" + d;
}

/* ---------- Agrupar por día ---------- */

const ZONA = "America/Argentina/Cordoba";

/** Fecha de hoy en Argentina, "AAAA-MM-DD" (el servidor puede estar en otra zona horaria). */
/** Día (AAAA-MM-DD) en Argentina de un momento guardado con hora. */
export const diaAR = (momento: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date(momento));
export const hoyAR = () => diaAR(new Date());

export const esDia = (s: string | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

/** Suma (o resta) días a una fecha "AAAA-MM-DD". */
export function sumarDias(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d + n));
  return f.toISOString().slice(0, 10);
}

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/** "Hoy", "Ayer", "Mañana" o "Lunes 14/12" (con el año si no es el actual). */
export function tituloDia(iso: string, hoy: string) {
  if (iso === hoy) return "Hoy";
  if (iso === sumarDias(hoy, -1)) return "Ayer";
  if (iso === sumarDias(hoy, 1)) return "Mañana";
  const [y, m, d] = iso.split("-").map(Number);
  const dia = DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${dia} ${d}/${m}${iso.slice(0, 4) !== hoy.slice(0, 4) ? `/${y}` : ""}`;
}

/** Agrupa una lista ya ordenada en bloques por día, respetando el orden de aparición dentro de cada día. */
export function agruparPorDia<T>(items: T[], dia: (x: T) => string, ascendente: boolean) {
  const grupos = new Map<string, T[]>();
  for (const x of items) {
    const k = dia(x);
    grupos.set(k, [...(grupos.get(k) ?? []), x]);
  }
  return [...grupos.entries()].sort(([a], [b]) => (ascendente ? a.localeCompare(b) : b.localeCompare(a)));
}
