// Tipos y opciones del pedido. Se usa tanto en el cliente como en el servidor.

import { feriado } from "@/lib/feriados";

export type Servicio = "volquete" | "obrador" | "bano" | "tierra" | "movimiento";
export type Carga = "basura" | "poda" | "tierra" | "escombro" | "otro";
export type TipoTierra = "negra" | "colorada" | "mezcla";
export type TrabajoSuelo = "nivelacion" | "excavacion" | "limpieza" | "relleno" | "otro";
export type UbicacionVolquete = "calle" | "terreno";
export type Horario = "todo" | "manana" | "tarde";
export type TipoCliente = "particular" | "empresa";
export type Pago = "efectivo" | "transferencia" | "cuenta_corriente";
export type LugarFinde = "no_finde" | "terreno" | "vereda" | "lote" | "coordinar";

export type Pedido = {
  servicios: Servicio[]; // se puede pedir más de uno a la vez
  volquetesCantidad: number; // volquete: cuántos (la app pide de a 1; el panel puede cargar más)
  carga: Carga | null; // volquete
  cargaOtro: string; // volquete: qué carga, si eligió "otro"
  tierraTipo: TipoTierra | null; // tierra
  tierraCantidad: number; // tierra: cantidad de volquetes
  banosCantidad: number; // baño químico
  banosMeses: number; // baño químico: meses de alquiler
  obradorCantidad: number; // obrador: cuántos
  obradorMeses: number; // obrador: meses de alquiler
  esEvento: boolean; // baño químico
  // Movimiento de suelo: pocos datos, el resto se coordina por teléfono.
  sueloTrabajo: TrabajoSuelo | null;
  sueloM2: number | null; // superficie aproximada (opcional)
  sueloDetalle: string; // comentario breve (opcional)
  ubicacionVolquete: UbicacionVolquete | null; // volquete: en la calle o adentro del terreno
  latitud: number | null; // punto en el mapa (opcional, "usar mi ubicación")
  longitud: number | null;
  calle: string;
  esSanFrancisco: boolean;
  localidad: string;
  indicaciones: string;
  fecha: string; // yyyy-mm-dd
  loAntesPosible: boolean; // si es true, la fecha es la de hoy
  horario: Horario;
  lugarFinde: LugarFinde | null; // volquete en la calle: dónde dejarlo si lo tiene el fin de semana (opcional)
  nombre: string;
  whatsapp: string;
  tipoCliente: TipoCliente;
  razonSocial: string;
  cuit: string;
  pago: Pago;
};

/** Una obra ya usada, para elegirla con un toque. */
export type Direccion = Pick<Pedido, "calle" | "esSanFrancisco" | "localidad" | "indicaciones" | "latitud" | "longitud">;

/** Datos con los que arranca el pedido de una empresa que entró a su portal. */
export type EmpresaPedido = {
  razonSocial: string;
  cuit: string;
  cuentaCorriente: boolean; // habilitada: no se pregunta la forma de pago
  nombre: string; // quien recibió la última vez
  whatsapp: string;
  direcciones: Direccion[];
};

export const pedidoVacio: Pedido = {
  servicios: [],
  volquetesCantidad: 1,
  carga: null,
  cargaOtro: "",
  tierraTipo: null,
  tierraCantidad: 1,
  banosCantidad: 1,
  banosMeses: 1,
  obradorCantidad: 1,
  obradorMeses: 1,
  esEvento: false,
  sueloTrabajo: null,
  sueloM2: null,
  sueloDetalle: "",
  ubicacionVolquete: null,
  latitud: null,
  longitud: null,
  calle: "",
  esSanFrancisco: true,
  localidad: "",
  indicaciones: "",
  fecha: "",
  loAntesPosible: false,
  horario: "todo",
  lugarFinde: null,
  nombre: "",
  whatsapp: "",
  tipoCliente: "particular",
  razonSocial: "",
  cuit: "",
  pago: "efectivo",
};

/** Metros cúbicos de tierra que entran en un volquete de EKONO. */
export const M3_POR_VOLQUETE = 5;

// El orden de esta lista es el orden en que se muestran y se guardan.
export const SERVICIOS: { id: Servicio; titulo: string; desc: string }[] = [
  { id: "volquete", titulo: "Volquete", desc: "Para retirar basura, poda, escombro y otros residuos. Alquiler diario." },
  { id: "obrador", titulo: "Obrador", desc: "Espacio cerrado para guardar materiales y equipos. Alquiler mensual." },
  { id: "bano", titulo: "Baño químico", desc: "Para tu obra o evento. Alquiler mensual." },
  { id: "tierra", titulo: "Tierra", desc: `Tierra negra, colorada o mezcla. Cada volquete trae aprox. ${M3_POR_VOLQUETE} m³.` },
  { id: "movimiento", titulo: "Movimiento de suelo", desc: "Nivelación, excavación, limpieza o relleno. Dejás tus datos y te llamamos para coordinar." },
];

export const CARGAS: { id: Carga; titulo: string; desc?: string }[] = [
  { id: "basura", titulo: "Basura general" },
  { id: "poda", titulo: "Restos de poda / jardinería" },
  { id: "tierra", titulo: "Tierra" },
  { id: "escombro", titulo: "Escombro" },
  { id: "otro", titulo: "Otro", desc: "Contanos qué vas a cargar." },
];

export const UBICACIONES: { id: UbicacionVolquete; titulo: string; desc: string }[] = [
  { id: "calle", titulo: "En la calle", desc: "Frente a la casa u obra, junto al cordón." },
  { id: "terreno", titulo: "Adentro del terreno", desc: "En la obra, patio o lote. Contanos cómo se entra." },
];

/** Lo que no se puede tirar en el volquete. */
export const PROHIBIDOS = "residuos peligrosos, patógenos o perecederos";

export const TRABAJOS_SUELO: { id: TrabajoSuelo; titulo: string }[] = [
  { id: "nivelacion", titulo: "Nivelación" },
  { id: "excavacion", titulo: "Excavación" },
  { id: "limpieza", titulo: "Limpieza de terreno" },
  { id: "relleno", titulo: "Relleno y compactación" },
  { id: "otro", titulo: "Otro / no estoy seguro" },
];

export const MAX_M2 = 100000;

export const HORARIOS: { id: Horario; titulo: string }[] = [
  { id: "todo", titulo: "Durante el día" },
  { id: "manana", titulo: "Por la mañana" },
  { id: "tarde", titulo: "Por la tarde" },
];

// Ordenanza municipal: los volquetes no pueden quedar en la vía pública el fin de semana.
export const LUGARES_FINDE: { id: LugarFinde; titulo: string; desc?: string }[] = [
  { id: "no_finde", titulo: "No lo voy a tener el finde", desc: "Lo retiramos en el día." },
  { id: "terreno", titulo: "Adentro del terreno o la obra" },
  { id: "vereda", titulo: "Arriba de la vereda", desc: "Sin cortar el paso de la gente." },
  { id: "lote", titulo: "En un lote de al lado", desc: "Con permiso del dueño." },
  { id: "coordinar", titulo: "Lo charlamos con EKONO", desc: "Te escribimos y le buscamos la vuelta." },
];
export const nombreLugarFinde = (l: LugarFinde | null) => LUGARES_FINDE.find((x) => x.id === l)?.titulo ?? "";

/** Día de la semana de una fecha yyyy-mm-dd (0 = domingo … 6 = sábado). */
export const diaSemana = (f: string) => {
  const [y, m, d] = f.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
};

/** Volquete en la calle: se le informa la ordenanza del fin de semana. */
export const volqueteEnLaCalle = (p: Pedido) => p.servicios.includes("volquete") && p.ubicacionVolquete === "calle";

/** Volquete en la calle con entrega un sábado: se informa la ordenanza del fin de semana. */
export const avisoFinde = (p: Pedido) =>
  volqueteEnLaCalle(p) && !p.loAntesPosible && /^\d{4}-\d{2}-\d{2}$/.test(p.fecha) && diaSemana(p.fecha) === 6;

/** Dónde dejarlo el fin de semana, si el cliente lo va a tener (no "no lo necesito"). */
export const lugarFindeAvisar = (l: LugarFinde | null) => (l && l !== "no_finde" ? l : null);

export const PAGOS: { id: Pago; titulo: string; desc: string; soloEmpresa?: boolean }[] = [
  { id: "efectivo", titulo: "Efectivo", desc: "Al recibir el servicio." },
  { id: "transferencia", titulo: "Transferencia", desc: "EKONO te envía los datos.", soloEmpresa: true },
  { id: "cuenta_corriente", titulo: "Cuenta corriente", desc: "Para empresas habilitadas.", soloEmpresa: true },
];

export const nombreServicio = (s: Servicio) => SERVICIOS.find((x) => x.id === s)?.titulo ?? "";
export const TIERRAS: { id: TipoTierra; titulo: string; desc: string }[] = [
  { id: "negra", titulo: "Tierra negra", desc: "Para jardín, césped y huerta." },
  { id: "colorada", titulo: "Tierra colorada", desc: "Para relleno y nivelación." },
  { id: "mezcla", titulo: "Tierra mezcla", desc: "Mezcla de tierra negra y colorada." },
];
export const nombreTierra = (t: TipoTierra | null) => TIERRAS.find((x) => x.id === t)?.titulo ?? "Tierra";
export const nombreCarga = (c: Carga | null) => CARGAS.find((x) => x.id === c)?.titulo ?? "";
export const nombreUbicacion = (u: UbicacionVolquete | null) => UBICACIONES.find((x) => x.id === u)?.titulo ?? "";
export const nombreTrabajoSuelo = (t: TrabajoSuelo | null) => TRABAJOS_SUELO.find((x) => x.id === t)?.titulo ?? "";
export const nombreHorario = (h: Horario) => HORARIOS.find((x) => x.id === h)?.titulo ?? "";
export const nombrePago = (p: Pago) => PAGOS.find((x) => x.id === p)?.titulo ?? "";

/** Servicios elegidos, sin repetidos y en el orden de la lista. */
export const serviciosOrdenados = (lista: Servicio[]) => SERVICIOS.map((s) => s.id).filter((id) => lista.includes(id));

/** "Volquete + Baño químico" */
export const nombreServicios = (lista: Servicio[]) => serviciosOrdenados(lista).map(nombreServicio).join(" + ");

/** Todos los servicios piden algún dato extra (el obrador, los meses). */
/** Solo movimiento de suelo: es una consulta, sin fecha ni pago. Se coordina todo por teléfono o WhatsApp. */
export const soloSuelo = (lista: Servicio[]) => lista.length > 0 && lista.every((s) => s === "movimiento");

export const necesitaDetalle = (lista: Servicio[]) => lista.length > 0;

/** Lo que va a cargar el volquete ("escombro", o lo que escribió si eligió "otro"). */
export const textoCarga = (p: Pedido) =>
  p.carga === "otro" ? p.cargaOtro.trim() : nombreCarga(p.carga).toLowerCase();

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Detalle legible de un servicio del pedido. */
export function detalleServicio(s: Servicio, p: Pedido): string {
  switch (s) {
    case "volquete":
      return [p.carga && `Carga: ${textoCarga(p)}`, p.ubicacionVolquete && nombreUbicacion(p.ubicacionVolquete).toLowerCase()].filter(Boolean).join(" · ");
    case "obrador":
      return `${p.obradorCantidad > 1 ? `${plural(p.obradorCantidad, "obrador", "obradores")} · ` : ""}Alquiler por ${plural(p.obradorMeses, "mes", "meses")}`;
    case "bano":
      return `${plural(p.banosCantidad, "baño", "baños")} · ${p.esEvento ? "para evento" : "para obra"} · ${plural(p.banosMeses, "mes", "meses")}`;
    case "movimiento":
      return [
        nombreTrabajoSuelo(p.sueloTrabajo),
        p.sueloM2 && `${p.sueloM2.toLocaleString("es-AR")} m² aprox.`,
        "te llamamos para coordinar",
      ].filter(Boolean).join(" · ");
    case "tierra":
      return `${nombreTierra(p.tierraTipo)} · ${plural(p.tierraCantidad, "volquete", "volquetes")} (${p.tierraCantidad * M3_POR_VOLQUETE} m³)`;
  }
}

/** Un renglón por servicio elegido: lo usan el resumen y el mail. */
export const lineasPedido = (p: Pedido) =>
  serviciosOrdenados(p.servicios).map((s) => ({ servicio: s, titulo: nombreServicio(s), detalle: detalleServicio(s, p) }));

export const soloDigitos = (s: string) => s.replace(/\D/g, "");

const fueraDeRango = (n: number) => !Number.isInteger(n) || n < 1 || n > 50;
export const MAX_MESES = 24;
const mesesInvalidos = (n: number) => !Number.isInteger(n) || n < 1 || n > MAX_MESES;

/** Valida un paso. Devuelve un mapa campo → mensaje (vacío si está todo bien). `conFeriados`: EKONO puede acordar un feriado. */
export function validarPaso(paso: string, p: Pedido, hoy: string, conFeriados = false): Record<string, string> {
  const e: Record<string, string> = {};
  const tiene = (s: Servicio) => p.servicios.includes(s);
  if (paso === "servicio" && serviciosOrdenados(p.servicios).length === 0)
    e.servicio = "Elegí al menos un servicio para continuar.";
  if (paso === "detalle") {
    // Qué se va a cargar: solo tiene sentido cuando se pide un volquete.
    if (tiene("volquete") && fueraDeRango(p.volquetesCantidad)) e.volquetesCantidad = "Indicá una cantidad entre 1 y 50.";
    if (tiene("volquete") && !p.carga) e.carga = "Elegí qué vas a cargar.";
    else if (tiene("volquete") && p.carga === "otro" && p.cargaOtro.trim().length < 2) e.cargaOtro = "Contanos qué vas a cargar.";
    if (tiene("tierra")) {
      if (!p.tierraTipo) e.tierraTipo = "Elegí el tipo de tierra.";
      if (fueraDeRango(p.tierraCantidad)) e.tierraCantidad = "Indicá una cantidad entre 1 y 50.";
    }
    if (tiene("bano") && fueraDeRango(p.banosCantidad)) e.banosCantidad = "Indicá una cantidad entre 1 y 50.";
    if (tiene("bano") && mesesInvalidos(p.banosMeses)) e.banosMeses = `Indicá entre 1 y ${MAX_MESES} meses.`;
    if (tiene("movimiento")) {
      if (!p.sueloTrabajo) e.sueloTrabajo = "Elegí qué trabajo necesitás.";
      if (p.sueloM2 != null && (!Number.isInteger(p.sueloM2) || p.sueloM2 < 1 || p.sueloM2 > MAX_M2))
        e.sueloM2 = "Indicá los m² como un número entero, o dejalo vacío.";
    }
    if (tiene("obrador") && fueraDeRango(p.obradorCantidad)) e.obradorCantidad = "Indicá una cantidad entre 1 y 50.";
    if (tiene("obrador") && mesesInvalidos(p.obradorMeses)) e.obradorMeses = `Indicá entre 1 y ${MAX_MESES} meses.`;
  }
  if (paso === "direccion") {
    if (p.calle.trim().length < 3) e.calle = "Ingresá calle y número.";
    if (tiene("volquete") && !p.ubicacionVolquete) e.ubicacionVolquete = "Elegí dónde dejamos el volquete.";
    const coords = [p.latitud, p.longitud];
    if (coords.some((c) => c != null) && (coords.some((c) => c == null || !Number.isFinite(c)) || Math.abs(p.latitud!) > 90 || Math.abs(p.longitud!) > 180))
      e.ubicacion = "La ubicación no es válida. Volvé a marcarla.";
    if (!p.esSanFrancisco && p.localidad.trim().length < 2) e.localidad = "Ingresá la localidad.";
  }
  if (paso === "fecha") {
    if (!p.fecha && !p.loAntesPosible) e.fecha = "Elegí una fecha de entrega.";
    else if (hoy && !p.loAntesPosible && p.fecha < hoy) e.fecha = "La fecha no puede ser anterior a hoy.";
    else if (!p.loAntesPosible && diaSemana(p.fecha) === 0) e.fecha = "Los domingos no hacemos entregas. Elegí otro día.";
    else if (!conFeriados && !p.loAntesPosible && feriado(p.fecha)) e.fecha = `Ese día es feriado (${feriado(p.fecha)}) y no hacemos entregas. Elegí otro.`;
    else if (!p.loAntesPosible && diaSemana(p.fecha) === 6 && p.horario !== "manana") e.horario = "Los sábados entregamos solo por la mañana.";
  }
  if (paso === "fecha" || paso === "contacto") {
    if (p.nombre.trim().length < 2) e.nombre = paso === "contacto" ? "Ingresá tu nombre." : "Ingresá el nombre de quien recibe.";
    const d = soloDigitos(p.whatsapp);
    if (d.length < 10 || d.length > 13) e.whatsapp = "Ingresá un número con característica, ej. 3564 15-123456.";
  }
  if (paso === "pago") {
    if (p.tipoCliente === "empresa") {
      if (p.razonSocial.trim().length < 2) e.razonSocial = "Ingresá la razón social.";
      if (soloDigitos(p.cuit).length !== 11) e.cuit = "El CUIT tiene 11 dígitos.";
    }
    if (p.pago === "cuenta_corriente" && p.tipoCliente !== "empresa")
      e.pago = "La cuenta corriente es solo para empresas.";
  }
  return e;
}
