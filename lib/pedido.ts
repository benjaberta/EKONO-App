// Tipos y opciones del pedido. Se usa tanto en el cliente como en el servidor.

export type Servicio = "volquete" | "obrador" | "bano" | "tierra" | "movimiento";
export type Carga = "basura" | "poda" | "tierra" | "escombro" | "otro";
export type TipoTierra = "negra" | "colorada" | "mezcla";
export type TrabajoSuelo = "nivelacion" | "excavacion" | "limpieza" | "relleno" | "otro";
export type AccesoMaquinas = "si" | "dificil" | "no_se";
export type UbicacionVolquete = "calle" | "terreno";
export type Horario = "todo" | "manana" | "tarde";
export type TipoCliente = "particular" | "empresa";
export type Pago = "efectivo" | "transferencia" | "cuenta_corriente";

export type Pedido = {
  servicios: Servicio[]; // se puede pedir más de uno a la vez
  carga: Carga | null; // volquete
  cargaOtro: string; // volquete: qué carga, si eligió "otro"
  tierraTipo: TipoTierra | null; // tierra
  tierraCantidad: number; // tierra: cantidad de volquetes
  banosCantidad: number; // baño químico
  banosMeses: number; // baño químico: meses de alquiler
  obradorMeses: number; // obrador: meses de alquiler
  esEvento: boolean; // baño químico
  sueloTrabajo: TrabajoSuelo | null; // movimiento de suelo
  sueloOtro: string; // movimiento de suelo: qué trabajo, si eligió "otro"
  sueloM2: number | null; // movimiento de suelo: superficie aproximada
  sueloAcceso: AccesoMaquinas | null; // movimiento de suelo: ¿entran las máquinas?
  sueloRetirarTierra: boolean; // movimiento de suelo: ¿hay que llevarse la tierra que sobra?
  sueloDetalle: string; // movimiento de suelo: descripción libre (opcional)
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
  nombre: string;
  whatsapp: string;
  tipoCliente: TipoCliente;
  razonSocial: string;
  cuit: string;
  pago: Pago;
};

export const pedidoVacio: Pedido = {
  servicios: [],
  carga: null,
  cargaOtro: "",
  tierraTipo: null,
  tierraCantidad: 1,
  banosCantidad: 1,
  banosMeses: 1,
  obradorMeses: 1,
  esEvento: false,
  sueloTrabajo: null,
  sueloOtro: "",
  sueloM2: null,
  sueloAcceso: null,
  sueloRetirarTierra: false,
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
  { id: "volquete", titulo: "Volquete", desc: "Para retirar basura, poda, escombro y otros residuos." },
  { id: "obrador", titulo: "Obrador", desc: "Espacio cerrado para guardar materiales y equipos. Alquiler mensual." },
  { id: "bano", titulo: "Baño químico", desc: "Para tu obra o evento. Alquiler mensual." },
  { id: "tierra", titulo: "Tierra", desc: `Tierra negra, colorada o mezcla. Cada volquete trae ${M3_POR_VOLQUETE} m³.` },
  { id: "movimiento", titulo: "Movimiento de suelo", desc: "Nivelación, excavación, limpieza o relleno de terrenos. EKONO lo coordina y te presupuesta." },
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
export const PROHIBIDOS = "neumáticos, baterías, pinturas, solventes, aceites, residuos peligrosos o patológicos";

export const TRABAJOS_SUELO: { id: TrabajoSuelo; titulo: string; desc: string }[] = [
  { id: "nivelacion", titulo: "Nivelación", desc: "Emparejar el terreno para construir o parquizar." },
  { id: "excavacion", titulo: "Excavación", desc: "Bases, zanjas, pileta, sótano o cisterna." },
  { id: "limpieza", titulo: "Limpieza de terreno", desc: "Sacar yuyos, escombro o restos antes de empezar la obra." },
  { id: "relleno", titulo: "Relleno y compactación", desc: "Subir el nivel del terreno o rellenar pozos." },
  { id: "otro", titulo: "Otro trabajo", desc: "Contanos qué necesitás." },
];

export const ACCESOS: { id: AccesoMaquinas; titulo: string; desc?: string; corto: string }[] = [
  { id: "si", titulo: "Sí, entra una máquina", desc: "Hay portón o espacio amplio desde la calle.", corto: "entran máquinas" },
  { id: "dificil", titulo: "El acceso es angosto", desc: "Pasillo, portón chico o terreno entre medianeras.", corto: "acceso angosto" },
  { id: "no_se", titulo: "No sé", corto: "acceso sin confirmar" },
];

export const MAX_M2 = 100000;

export const HORARIOS: { id: Horario; titulo: string }[] = [
  { id: "todo", titulo: "Durante el día" },
  { id: "manana", titulo: "Por la mañana" },
  { id: "tarde", titulo: "Por la tarde" },
];

export const PAGOS: { id: Pago; titulo: string; desc: string; soloEmpresa?: boolean }[] = [
  { id: "efectivo", titulo: "Efectivo", desc: "Al recibir el servicio." },
  { id: "transferencia", titulo: "Transferencia", desc: "EKONO te envía los datos." },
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
/** "entran máquinas", "acceso angosto"… (para resúmenes). */
export const nombreAcceso = (a: AccesoMaquinas | null) => ACCESOS.find((x) => x.id === a)?.corto ?? "";
export const nombreHorario = (h: Horario) => HORARIOS.find((x) => x.id === h)?.titulo ?? "";
export const nombrePago = (p: Pago) => PAGOS.find((x) => x.id === p)?.titulo ?? "";

/** Servicios elegidos, sin repetidos y en el orden de la lista. */
export const serviciosOrdenados = (lista: Servicio[]) => SERVICIOS.map((s) => s.id).filter((id) => lista.includes(id));

/** "Volquete + Baño químico" */
export const nombreServicios = (lista: Servicio[]) => serviciosOrdenados(lista).map(nombreServicio).join(" + ");

/** Todos los servicios piden algún dato extra (el obrador, los meses). */
export const necesitaDetalle = (lista: Servicio[]) => lista.length > 0;

/** Lo que va a cargar el volquete ("escombro", o lo que escribió si eligió "otro"). */
export const textoCarga = (p: Pedido) =>
  p.carga === "otro" ? p.cargaOtro.trim() : nombreCarga(p.carga).toLowerCase();

/** "Nivelación", o lo que escribió si eligió "otro trabajo". */
export const textoTrabajoSuelo = (p: Pedido) =>
  p.sueloTrabajo === "otro" ? p.sueloOtro.trim() : nombreTrabajoSuelo(p.sueloTrabajo);

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Detalle legible de un servicio del pedido. */
export function detalleServicio(s: Servicio, p: Pedido): string {
  switch (s) {
    case "volquete":
      return [p.carga && `Carga: ${textoCarga(p)}`, p.ubicacionVolquete && nombreUbicacion(p.ubicacionVolquete).toLowerCase()].filter(Boolean).join(" · ");
    case "obrador":
      return `Alquiler por ${plural(p.obradorMeses, "mes", "meses")}`;
    case "bano":
      return `${plural(p.banosCantidad, "baño", "baños")} · ${p.esEvento ? "para evento" : "para obra"} · ${plural(p.banosMeses, "mes", "meses")}`;
    case "movimiento":
      return [
        textoTrabajoSuelo(p),
        p.sueloM2 && `${p.sueloM2.toLocaleString("es-AR")} m² aprox.`,
        p.sueloAcceso && nombreAcceso(p.sueloAcceso),
        p.sueloRetirarTierra && "retirar la tierra que sobre",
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

/** Valida un paso. Devuelve un mapa campo → mensaje (vacío si está todo bien). */
export function validarPaso(paso: string, p: Pedido, hoy: string): Record<string, string> {
  const e: Record<string, string> = {};
  const tiene = (s: Servicio) => p.servicios.includes(s);
  if (paso === "servicio" && serviciosOrdenados(p.servicios).length === 0)
    e.servicio = "Elegí al menos un servicio para continuar.";
  if (paso === "detalle") {
    // Qué se va a cargar: solo tiene sentido cuando se pide un volquete.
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
      else if (p.sueloTrabajo === "otro" && p.sueloOtro.trim().length < 3) e.sueloOtro = "Contanos qué trabajo necesitás.";
      if (p.sueloM2 == null || !Number.isInteger(p.sueloM2) || p.sueloM2 < 1 || p.sueloM2 > MAX_M2)
        e.sueloM2 = "Indicá la superficie aproximada en m² (un número entero).";
      if (!p.sueloAcceso) e.sueloAcceso = "Indicá si pueden entrar las máquinas.";
    }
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
    if (p.nombre.trim().length < 2) e.nombre = "Ingresá el nombre de quien recibe.";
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
