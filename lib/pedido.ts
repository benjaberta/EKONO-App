// Tipos y opciones del pedido. Se usa tanto en el cliente como en el servidor.

export type Servicio = "volquete" | "obrador" | "bano" | "tierra";
export type Carga = "basura" | "poda" | "tierra" | "escombro" | "otro";
export type TipoTierra = "negra" | "colorada" | "mezcla";
export type Horario = "todo" | "manana" | "tarde";
export type TipoCliente = "particular" | "empresa";
export type Pago = "efectivo" | "transferencia" | "cuenta_corriente";

export type Pedido = {
  servicios: Servicio[]; // se puede pedir más de uno a la vez
  carga: Carga | null; // volquete
  tierraTipo: TipoTierra | null; // tierra
  tierraCantidad: number; // tierra: cantidad de volquetes
  banosCantidad: number; // baño químico
  esEvento: boolean; // baño químico
  calle: string;
  esSanFrancisco: boolean;
  localidad: string;
  indicaciones: string;
  fecha: string; // yyyy-mm-dd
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
  tierraTipo: null,
  tierraCantidad: 1,
  banosCantidad: 1,
  esEvento: false,
  calle: "",
  esSanFrancisco: true,
  localidad: "",
  indicaciones: "",
  fecha: "",
  horario: "todo",
  nombre: "",
  whatsapp: "",
  tipoCliente: "particular",
  razonSocial: "",
  cuit: "",
  pago: "efectivo",
};

// El orden de esta lista es el orden en que se muestran y se guardan.
export const SERVICIOS: { id: Servicio; titulo: string; desc: string }[] = [
  { id: "volquete", titulo: "Volquete", desc: "Para retirar basura, poda o restos de obra." },
  { id: "obrador", titulo: "Obrador", desc: "Espacio cerrado para guardar materiales y equipos. Alquiler mensual." },
  { id: "bano", titulo: "Baño químico", desc: "Para tu obra o evento. EKONO confirma plazo y condiciones." },
  { id: "tierra", titulo: "Tierra", desc: "Tierra negra, colorada o mezcla, por cantidad de volquetes." },
];

export const CARGAS: { id: Carga; titulo: string; desc?: string }[] = [
  { id: "basura", titulo: "Basura general" },
  { id: "poda", titulo: "Restos de poda / jardinería" },
  { id: "tierra", titulo: "Tierra" },
  { id: "escombro", titulo: "Escombro" },
  { id: "otro", titulo: "Otro", desc: "EKONO te consulta los detalles." },
];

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
export const nombreHorario = (h: Horario) => HORARIOS.find((x) => x.id === h)?.titulo ?? "";
export const nombrePago = (p: Pago) => PAGOS.find((x) => x.id === p)?.titulo ?? "";

/** Servicios elegidos, sin repetidos y en el orden de la lista. */
export const serviciosOrdenados = (lista: Servicio[]) => SERVICIOS.map((s) => s.id).filter((id) => lista.includes(id));

/** "Volquete + Baño químico" */
export const nombreServicios = (lista: Servicio[]) => serviciosOrdenados(lista).map(nombreServicio).join(" + ");

/** El paso "detalle" solo existe si algún servicio pide algo extra (el obrador no). */
export const necesitaDetalle = (lista: Servicio[]) => lista.some((s) => s !== "obrador");

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Detalle legible de un servicio del pedido. */
export function detalleServicio(s: Servicio, p: Pedido): string {
  switch (s) {
    case "volquete":
      return p.carga ? `Carga: ${nombreCarga(p.carga).toLowerCase()}` : "";
    case "obrador":
      return "Alquiler mensual";
    case "bano":
      return `${plural(p.banosCantidad, "baño", "baños")} · ${p.esEvento ? "para evento" : "para obra"}`;
    case "tierra":
      return `${nombreTierra(p.tierraTipo)} · ${plural(p.tierraCantidad, "volquete", "volquetes")}`;
  }
}

/** Un renglón por servicio elegido: lo usan el resumen y el mail. */
export const lineasPedido = (p: Pedido) =>
  serviciosOrdenados(p.servicios).map((s) => ({ servicio: s, titulo: nombreServicio(s), detalle: detalleServicio(s, p) }));

export const soloDigitos = (s: string) => s.replace(/\D/g, "");

const fueraDeRango = (n: number) => !Number.isInteger(n) || n < 1 || n > 50;

/** Valida un paso. Devuelve un mapa campo → mensaje (vacío si está todo bien). */
export function validarPaso(paso: string, p: Pedido, hoy: string): Record<string, string> {
  const e: Record<string, string> = {};
  const tiene = (s: Servicio) => p.servicios.includes(s);
  if (paso === "servicio" && serviciosOrdenados(p.servicios).length === 0)
    e.servicio = "Elegí al menos un servicio para continuar.";
  if (paso === "detalle") {
    // Qué se va a cargar: solo tiene sentido cuando se pide un volquete.
    if (tiene("volquete") && !p.carga) e.carga = "Elegí qué vas a cargar.";
    if (tiene("tierra")) {
      if (!p.tierraTipo) e.tierraTipo = "Elegí el tipo de tierra.";
      if (fueraDeRango(p.tierraCantidad)) e.tierraCantidad = "Indicá una cantidad entre 1 y 50.";
    }
    if (tiene("bano") && fueraDeRango(p.banosCantidad)) e.banosCantidad = "Indicá una cantidad entre 1 y 50.";
  }
  if (paso === "direccion") {
    if (p.calle.trim().length < 3) e.calle = "Ingresá calle y número.";
    if (!p.esSanFrancisco && p.localidad.trim().length < 2) e.localidad = "Ingresá la localidad.";
  }
  if (paso === "fecha") {
    if (!p.fecha) e.fecha = "Elegí una fecha de entrega.";
    else if (hoy && p.fecha < hoy) e.fecha = "La fecha no puede ser anterior a hoy.";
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
